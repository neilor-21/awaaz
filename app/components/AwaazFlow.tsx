"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LANGUAGES } from "@/lib/i18n";
import { DEMO_SAMPLES, type LanguageCode, type Urgency } from "@/lib/taxonomy";
import { speakCaseCode, speakText } from "@/lib/speech";

type Step = "home" | "recording" | "clarify" | "review" | "created" | "emergency";

interface DraftCase {
  transcript: string;
  category: string;
  category_label: string;
  department: string;
  secondary_department: string | null;
  expected_resolution: string;
  location: string;
  duration: string;
  urgency: Urgency;
  missing_fields: string[];
  confidence: number;
  needs_human_review: boolean;
  emergency: boolean;
}

export default function AwaazFlow() {
  const [lang, setLang] = useState<LanguageCode>("en");
  const [step, setStep] = useState<Step>("home");
  const [transcript, setTranscript] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [isRecording, setIsRecording] = useState(false);
  const [micError, setMicError] = useState("");
  const [showTypeBox, setShowTypeBox] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [draft, setDraft] = useState<DraftCase | null>(null);
  const [questionsAsked, setQuestionsAsked] = useState(0);
  const [clarifyAnswer, setClarifyAnswer] = useState("");
  const [createdCode, setCreatedCode] = useState("");
  const [loading, setLoading] = useState(false);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recogRef = useRef<unknown>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const silenceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const t = LANGUAGES[lang];

  function handleLangChange(next: LanguageCode) {
    setLang(next);
    speakText(LANGUAGES[next].greeting, LANGUAGES[next].speechLang);
  }

  function stopMedia() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (silenceRef.current) clearTimeout(silenceRef.current);
    try {
      mediaRef.current?.stop();
      mediaRef.current?.stream.getTracks().forEach((tr) => tr.stop());
    } catch {}
    try {
      (recogRef.current as { stop?: () => void } | null)?.stop?.();
    } catch {}
    setIsRecording(false);
  }

  useEffect(() => () => stopMedia(), []);

  async function startRecording() {
    setMicError("");
    setStatusNote("");
    setTranscript("");
    setShowTypeBox(false);
    setSecondsLeft(60);
    setStep("recording");
    speakText(t.greeting, t.speechLang);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start();
      mediaRef.current = recorder;
      setIsRecording(true);

      // Browser Web Speech live transcript fallback
      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

      if (SpeechRec) {
        const rec = new SpeechRec() as {
          lang: string;
          continuous: boolean;
          interimResults: boolean;
          onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
          start: () => void;
        };
        rec.lang = t.speechLang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (ev) => {
          let full = "";
          for (let i = 0; i < ev.results.length; i++) {
            full += ev.results[i][0].transcript + " ";
          }
          setTranscript(full.trim());
        };
        rec.start();
        recogRef.current = rec;
      }

      timerRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            finishRecording();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // 5-second silence prompt
      silenceRef.current = setTimeout(() => {
        setTranscript((curr) => {
          if (!curr.trim()) {
            setStatusNote(t.lowConfidence);
            speakText(t.lowConfidence, t.speechLang);
          }
          return curr;
        });
      }, 5000);
    } catch {
      setMicError("Microphone permission denied or unavailable. Use 'Type Instead' or try a Demo Sample below.");
      setShowTypeBox(true);
    }
  }

  async function finishRecording() {
    stopMedia();
    setLoading(true);
    let finalTranscript = transcript.trim();

    if (chunksRef.current.length > 0) {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const fd = new FormData();
      fd.append("file", blob, "complaint.webm");
      fd.append("language", lang);
      try {
        const res = await fetch("/api/transcribe", { method: "POST", body: fd });
        const data = await res.json();
        if (data.mode === "live" && data.transcript) {
          finalTranscript = data.transcript;
          setTranscript(finalTranscript);
        }
      } catch {}
    }

    if (!finalTranscript) {
      setLoading(false);
      setStatusNote(t.lowConfidence);
      speakText(t.lowConfidence, t.speechLang);
      setShowTypeBox(true);
      return;
    }

    await runExtraction(finalTranscript);
  }

  async function runExtraction(textToAnalyze: string) {
    setLoading(true);
    setTranscript(textToAnalyze);
    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcript: textToAnalyze, language: lang }),
      });
      const data: DraftCase = await res.json();
      const nextDraft: DraftCase = { ...data, transcript: textToAnalyze };
      setDraft(nextDraft);
      setQuestionsAsked(0);

      if (nextDraft.emergency) {
        setStep("emergency");
        speakText("Emergency detected. Please call 112 immediately.", t.speechLang);
      } else if (nextDraft.missing_fields.length > 0) {
        setStep("clarify");
        const firstField = nextDraft.missing_fields[0];
        const q =
          firstField === "location"
            ? t.askLocation
            : firstField === "duration"
            ? t.askDuration
            : t.askUrgency;
        speakText(q, t.speechLang);
      } else {
        goToReview(nextDraft);
      }
    } finally {
      setLoading(false);
    }
  }

  function submitClarification() {
    if (!draft || !clarifyAnswer.trim()) return;
    const field = draft.missing_fields[0];
    const updated: DraftCase = {
      ...draft,
      [field]: clarifyAnswer.trim(),
      missing_fields: draft.missing_fields.slice(1),
    };
    setDraft(updated);
    setClarifyAnswer("");
    const nextCount = questionsAsked + 1;
    setQuestionsAsked(nextCount);

    if (updated.missing_fields.length > 0 && nextCount < 3) {
      const nextField = updated.missing_fields[0];
      const q =
        nextField === "location"
          ? t.askLocation
          : nextField === "duration"
          ? t.askDuration
          : t.askUrgency;
      speakText(q, t.speechLang);
    } else {
      goToReview(updated);
    }
  }

  function goToReview(d: DraftCase) {
    setStep("review");
    const summary = `${d.category_label} at ${d.location || "unspecified location"} for ${d.duration || "unspecified time"}. Department: ${d.department}. ${t.confirmPrompt}`;
    speakText(summary, t.speechLang);
  }

  async function confirmAndCreateCase() {
    if (!draft) return;
    setLoading(true);
    try {
      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, language: lang }),
      });
      const data = await res.json();
      const code = data.case.case_code;
      setCreatedCode(code);

      // Save to localStorage for "My complaint" quick lookup
      const prev = JSON.parse(localStorage.getItem("awaaz_my_cases") || "[]");
      localStorage.setItem("awaaz_my_cases", JSON.stringify([data.case, ...prev]));

      setStep("created");
      speakCaseCode(code, t.speechLang);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-md space-y-5">
        {/* Header + Language Switcher */}
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-teal-900 tracking-tight">Awaaz</h1>
            <p className="text-xs text-slate-600">{t.noMiddleman}</p>
          </div>
          <div className="flex gap-1.5 flex-wrap justify-end">
            {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => (
              <button
                key={code}
                onClick={() => handleLangChange(code)}
                className={`px-2.5 py-1.5 rounded-lg text-sm font-semibold border ${
                  lang === code
                    ? "bg-teal-800 text-white border-teal-800"
                    : "bg-white text-slate-800 border-slate-300"
                }`}
              >
                {LANGUAGES[code].nativeLabel}
              </button>
            ))}
          </div>
        </header>

        {/* STEP: HOME */}
        {step === "home" && (
          <main className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-6 text-center">
            <p className="text-lg font-medium text-slate-800">{t.greeting}</p>
            <p className="text-xs text-slate-500">
              Your voice may be processed to create this complaint. You can delete or edit before submitting.
            </p>

            <button
              onClick={startRecording}
              className="w-full py-6 rounded-2xl bg-teal-800 hover:bg-teal-900 text-white text-xl font-bold shadow-md active:scale-95 transition"
            >
              🎤 {t.speakBtn}
            </button>

            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/status"
                className="py-3 px-4 rounded-xl border-2 border-teal-800 text-teal-900 font-bold text-center"
              >
                {t.checkStatusBtn}
              </Link>
              <Link
                href="/admin"
                className="py-3 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-center"
              >
                Admin View
              </Link>
            </div>

            {/* Demo Mode Samples */}
            <div className="pt-4 border-t border-slate-200 text-left space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Demo Mode (3 Sample Complaints)
              </p>
              {DEMO_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  onClick={() => {
                    setLang(sample.language);
                    runExtraction(sample.transcript);
                  }}
                  className="w-full text-left p-2.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-sm font-medium text-slate-800"
                >
                  ▶ {sample.label}
                </button>
              ))}
            </div>
          </main>
        )}

        {/* STEP: RECORDING */}
        {step === "recording" && (
          <main className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-5">
            <div className="flex justify-between items-center">
              <span className="text-sm font-bold text-red-600">
                {isRecording ? "● Recording..." : "Recording stopped"}
              </span>
              <span className="text-lg font-mono font-bold text-slate-800">{secondsLeft}s</span>
            </div>

            {/* Simple animated waveform bars */}
            {isRecording && (
              <div className="flex items-center justify-center gap-1.5 h-12 bg-slate-100 rounded-xl p-2">
                {[1, 2, 3, 4, 5, 6, 7].map((bar) => (
                  <div
                    key={bar}
                    className="w-2 bg-teal-700 rounded-full animate-pulse"
                    style={{ height: `${20 + ((bar * 17) % 28)}px` }}
                  />
                ))}
              </div>
            )}

            {micError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                {micError}
              </div>
            )}
            {statusNote && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-900">
                {statusNote}
              </div>
            )}

            <div className="p-3 rounded-xl bg-slate-100 min-h-20 text-base text-slate-900">
              {transcript || "Listening... speak clearly in Hindi, English, Tamil, Bengali, or Hinglish."}
            </div>

            {showTypeBox && (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Type your complaint here..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-base"
                />
                <button
                  onClick={() => runExtraction(transcript)}
                  disabled={!transcript.trim() || loading}
                  className="w-full py-3 rounded-xl bg-teal-800 text-white font-bold"
                >
                  Continue
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              {isRecording ? (
                <button
                  onClick={finishRecording}
                  className="col-span-2 py-4 rounded-xl bg-red-600 text-white text-lg font-bold"
                >
                  ⏹ {t.stopBtn}
                </button>
              ) : (
                <>
                  <button
                    onClick={startRecording}
                    className="py-3 rounded-xl border border-slate-300 font-bold"
                  >
                    Re-record
                  </button>
                  <button
                    onClick={() => setShowTypeBox(true)}
                    className="py-3 rounded-xl border border-slate-300 font-bold"
                  >
                    {t.typeInsteadBtn}
                  </button>
                </>
              )}
            </div>
          </main>
        )}

        {/* STEP: EMERGENCY 112 */}
        {step === "emergency" && (
          <main className="bg-red-50 rounded-2xl border-2 border-red-600 p-6 space-y-5 text-center">
            <h2 className="text-2xl font-extrabold text-red-800">Emergency Detected</h2>
            <p className="text-base text-red-900 font-medium">
              Your message mentions an immediate danger. Please call emergency services right now.
            </p>
            <a
              href="tel:112"
              className="block w-full py-5 rounded-2xl bg-red-600 text-white text-2xl font-extrabold shadow"
            >
              📞 Call 112 Now
            </a>
            <p className="text-sm text-red-800">Police: 100 | Fire: 101 | Ambulance: 108</p>
            <button
              onClick={() => setStep("home")}
              className="w-full py-3 rounded-xl border border-red-400 text-red-900 font-bold"
            >
              Back to Home
            </button>
          </main>
        )}

        {/* STEP: CLARIFY (MAX 3 QUESTIONS) */}
        {step === "clarify" && draft && (
          <main className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <p className="text-xs font-bold uppercase text-teal-800">
              Question {questionsAsked + 1} of {Math.min(3, questionsAsked + draft.missing_fields.length)}
            </p>
            <h2 className="text-xl font-bold text-slate-900">
              {draft.missing_fields[0] === "location"
                ? t.askLocation
                : draft.missing_fields[0] === "duration"
                ? t.askDuration
                : t.askUrgency}
            </h2>
            <input
              type="text"
              value={clarifyAnswer}
              onChange={(e) => setClarifyAnswer(e.target.value)}
              placeholder="Type answer (e.g. Ward 12 or 4 days)"
              className="w-full p-3.5 rounded-xl border-2 border-slate-300 text-lg"
            />
            <div className="flex gap-3">
              <button
                onClick={submitClarification}
                className="flex-1 py-3.5 rounded-xl bg-teal-800 text-white font-bold text-lg"
              >
                Next
              </button>
              <button
                onClick={() => goToReview(draft)}
                className="py-3.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold"
              >
                Skip
              </button>
            </div>
          </main>
        )}

        {/* STEP: REVIEW CASE CARD */}
        {step === "review" && draft && (
          <main className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-teal-900">Review Your Case</h2>
              {draft.needs_human_review && (
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                  Human Reviewer Flagged
                </span>
              )}
            </div>

            {draft.secondary_department && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                <p className="text-sm font-bold text-amber-900">Two departments could apply. Choose one:</p>
                <div className="flex flex-col gap-2">
                  {[draft.department, draft.secondary_department].map((dept) => (
                    <button
                      key={dept}
                      onClick={() => setDraft({ ...draft, department: dept, secondary_department: null })}
                      className="p-2 rounded-lg bg-white border border-amber-400 text-left text-sm font-semibold"
                    >
                      {dept}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3 text-base">
              {[
                { label: "Category", key: "category_label", val: draft.category_label },
                { label: "Location", key: "location", val: draft.location },
                { label: "Duration", key: "duration", val: draft.duration },
                { label: "Department", key: "department", val: draft.department },
                { label: "Urgency", key: "urgency", val: draft.urgency },
              ].map((item) => {
                const ok = Boolean(item.val && item.val !== "Not specified");
                return (
                  <div
                    key={item.key}
                    className={`p-3 rounded-xl border-2 ${
                      ok ? "border-emerald-500 bg-emerald-50" : "border-amber-500 bg-amber-50"
                    }`}
                  >
                    <div className="flex justify-between text-xs font-bold uppercase text-slate-600">
                      <span>{item.label}</span>
                      <span>{ok ? "Confirmed" : "Needs checking"}</span>
                    </div>
                    <input
                      value={item.val}
                      onChange={(e) => setDraft({ ...draft, [item.key]: e.target.value })}
                      className="w-full bg-transparent font-bold text-lg text-slate-900 focus:outline-none mt-1"
                    />
                  </div>
                );
              })}
            </div>

            <p className="text-sm font-semibold text-slate-700">{t.confirmPrompt}</p>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={confirmAndCreateCase}
                disabled={loading}
                className="py-4 rounded-xl bg-emerald-700 text-white text-lg font-bold"
              >
                ✓ Yes, Submit
              </button>
              <button
                onClick={startRecording}
                className="py-4 rounded-xl border-2 border-slate-300 text-slate-800 font-bold"
              >
                Re-record
              </button>
            </div>
          </main>
        )}

        {/* STEP: CASE CREATED */}
        {step === "created" && draft && (
          <main className="bg-white rounded-2xl shadow-sm border-2 border-emerald-600 p-6 space-y-5 text-center">
            <p className="text-sm font-bold uppercase text-emerald-700">Complaint Registered</p>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-xs text-slate-600">Your Case ID</p>
              <p className="text-3xl font-extrabold tracking-wider text-emerald-900 mt-1">{createdCode}</p>
            </div>
            <div className="text-left space-y-2 text-sm text-slate-700">
              <p><strong>Responsible Office:</strong> {draft.department}</p>
              <p><strong>Expected Resolution:</strong> {draft.expected_resolution}</p>
            </div>
            <button
              onClick={() => speakCaseCode(createdCode, t.speechLang)}
              className="w-full py-3 rounded-xl border-2 border-teal-800 text-teal-900 font-bold"
            >
              🔊 Speak Case ID Again
            </button>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href={`/status?code=${createdCode}`}
                className="py-3 rounded-xl bg-teal-800 text-white font-bold"
              >
                {t.checkStatusBtn}
              </Link>
              <button
                onClick={() => setStep("home")}
                className="py-3 rounded-xl border border-slate-300 font-bold"
              >
                New Complaint
              </button>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}