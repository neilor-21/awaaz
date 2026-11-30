"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LANGUAGES } from "@/lib/i18n";
import { DEMO_SAMPLES, type LanguageCode, type Urgency } from "@/lib/taxonomy";
import { speakCaseCode, speakText } from "@/lib/speech";

type Step = "home" | "recording" | "loading" | "clarify" | "review" | "created" | "emergency";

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
      setMicError("Microphone permission denied or unavailable. Use 'Type Instead' or try a Demo Sample.");
      setShowTypeBox(true);
    }
  }

  async function finishRecording() {
    stopMedia();
    setStep("loading");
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
      setStep("recording");
      setStatusNote(t.lowConfidence);
      speakText(t.lowConfidence, t.speechLang);
      setShowTypeBox(true);
      return;
    }

    await runExtraction(finalTranscript);
  }

  async function runExtraction(textToAnalyze: string) {
    setStep("loading");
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
          firstField === "location" ? t.askLocation : firstField === "duration" ? t.askDuration : t.askUrgency;
        speakText(q, t.speechLang);
      } else {
        goToReview(nextDraft);
      }
    } catch {
      setStep("home");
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
        nextField === "location" ? t.askLocation : nextField === "duration" ? t.askDuration : t.askUrgency;
      speakText(q, t.speechLang);
    } else {
      goToReview(updated);
    }
  }

  function goToReview(d: DraftCase) {
    setStep("review");
    const summary = `${d.category_label} at ${d.location || "unspecified location"} for ${
      d.duration || "unspecified time"
    }. Department: ${d.department}. ${t.confirmPrompt}`;
    speakText(summary, t.speechLang);
  }

  async function confirmAndCreateCase() {
    if (!draft) return;
    setStep("loading");
    const res = await fetch("/api/cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...draft, language: lang }),
    });
    const data = await res.json();
    const code = data.case.case_code;
    setCreatedCode(code);

    const prev = JSON.parse(localStorage.getItem("awaaz_my_cases") || "[]");
    localStorage.setItem("awaaz_my_cases", JSON.stringify([data.case, ...prev]));

    setStep("created");
    speakCaseCode(code, t.speechLang);
  }

  const elapsed = 60 - secondsLeft;
  const formattedTimer = `00:${String(elapsed).padStart(2, "0")}`;

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#0b162c] flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-4xl space-y-6">
        {/* Top Navigation Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <button onClick={() => setStep("home")} className="flex items-center gap-2.5 text-left">
            <span className="w-9 h-9 bg-[#0b162c] text-white flex items-center justify-center font-black text-lg border-2 border-black">
              🎤
            </span>
            <span className="text-2xl font-black tracking-tight text-[#0b162c]">Awaaz</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(LANGUAGES) as LanguageCode[]).map((code) => (
              <button
                key={code}
                onClick={() => handleLangChange(code)}
                className={`awaaz-btn px-3 py-1.5 text-xs ${
                  lang === code ? "bg-[#0b162c] text-white" : "bg-white text-[#0b162c]"
                }`}
              >
                {lang === code ? `✓ ${LANGUAGES[code].nativeLabel}` : LANGUAGES[code].nativeLabel}
              </button>
            ))}
            <a
              href="tel:112"
              className="awaaz-btn px-3 py-1.5 text-xs bg-[#991b1b] text-white"
            >
              📞 EMERGENCY: CALL 112
            </a>
          </div>
        </header>

        {/* STEP 1 & 2: HOME */}
        {step === "home" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              {/* Left Column */}
              <div className="space-y-4">
                <h1 className="text-4xl font-black leading-tight text-[#0b162c]">
                  What do you need help with?
                </h1>
                <p className="text-lg font-bold text-[#0b162c]">{t.greeting}</p>
                <p className="text-sm text-slate-700 font-medium">
                  Speak your complaint. We&apos;ll take it forward.
                </p>

                <div className="flex flex-col gap-3 pt-2 max-w-xs">
                  <Link href="/status" className="awaaz-btn bg-white text-[#0b162c] py-3 px-4 text-sm text-center">
                    🔍 {t.checkStatusBtn}
                  </Link>
                  <Link href="/admin" className="awaaz-btn bg-white text-[#0b162c] py-3 px-4 text-sm text-center">
                    📋 ADMIN DASHBOARD
                  </Link>
                </div>
              </div>

              {/* Right Column: Big Amber Speak Card */}
              <div className="awaaz-card p-8 flex flex-col items-center text-center space-y-5">
                <button
                  onClick={startRecording}
                  className="awaaz-btn w-44 h-44 bg-[#f5a623] text-[#0b162c] flex flex-col items-center justify-center gap-2"
                >
                  <span className="text-4xl">🎤</span>
                  <span className="text-lg font-black">SPEAK</span>
                </button>
                <p className="font-bold text-base">Tap and speak your complaint</p>
                <button
                  onClick={() => {
                    setStep("recording");
                    setShowTypeBox(true);
                  }}
                  className="awaaz-btn bg-white text-[#0b162c] px-5 py-2.5 text-sm"
                >
                  T {t.typeInsteadBtn}
                </button>
                <p className="text-[11px] text-slate-500">
                  Your voice may be processed to create this complaint.
                </p>
              </div>
            </div>

            {/* 3-Step Bar */}
            <div className="grid grid-cols-3 gap-4">
              {[
                { num: "1", title: "Speak", icon: "🎤" },
                { num: "2", title: "Confirm", icon: "✓" },
                { num: "3", title: "Track", icon: "🔍" },
              ].map((item) => (
                <div key={item.num} className="awaaz-card p-4 space-y-2">
                  <span className="inline-flex w-7 h-7 rounded-full bg-[#0b162c] text-white text-xs font-black items-center justify-center">
                    {item.num}
                  </span>
                  <p className="font-black text-base">{item.title}</p>
                  <p className="text-sm">{item.icon}</p>
                </div>
              ))}
            </div>

            <p className="text-center font-bold text-sm text-[#0b162c]">{t.noMiddleman}</p>

            {/* Demo Mode Strip */}
            <div className="awaaz-card p-4 space-y-3">
              <p className="text-xs font-black uppercase tracking-wider text-[#b45309]">
                Demo Mode — Try 3 Sample Complaints
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {DEMO_SAMPLES.map((sample) => (
                  <button
                    key={sample.id}
                    onClick={() => {
                      setLang(sample.language);
                      runExtraction(sample.transcript);
                    }}
                    className="awaaz-btn bg-[#fef3c7] text-[#0b162c] p-3 text-xs text-left"
                  >
                    ▶ {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3a: RECORDING (Deep Navy) */}
        {step === "recording" && (
          <div className="max-w-md mx-auto awaaz-card-dark p-6 space-y-6">
            <div className="flex justify-between items-center">
              <span className="px-2.5 py-1 border-2 border-white text-xs font-black uppercase">
                🎤 {isRecording ? "LISTENING" : "READY"}
              </span>
              <span className="text-xs font-mono text-slate-300">{secondsLeft}s left</span>
            </div>

            <div className="text-center space-y-4">
              <p className="text-5xl font-black font-mono tracking-wider">{formattedTimer}</p>
              <div className="w-36 h-36 mx-auto bg-[#3b82f6] border-3 border-black flex flex-col items-center justify-center gap-1">
                <span className="text-3xl">🎤</span>
                <span className="text-xs font-black uppercase">{isRecording ? "LISTENING" : "PAUSED"}</span>
              </div>

              {isRecording && (
                <div className="flex items-center justify-center gap-1.5 h-10">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((bar) => (
                    <div
                      key={bar}
                      className="w-1.5 bg-[#f5a623] animate-pulse"
                      style={{ height: `${14 + ((bar * 19) % 26)}px` }}
                    />
                  ))}
                </div>
              )}
              <p className="text-sm text-slate-200">Speak clearly. You can pause and continue.</p>
            </div>

            {micError && (
              <div className="p-3 bg-[#991b1b] border-2 border-black text-xs font-bold text-white">{micError}</div>
            )}
            {statusNote && (
              <div className="p-3 bg-[#fef3c7] border-2 border-black text-xs font-bold text-black">{statusNote}</div>
            )}

            <div className="p-3 bg-white text-black border-2 border-black min-h-[70px] text-sm font-semibold">
              {transcript || "Live transcript will appear here..."}
            </div>

            {showTypeBox && (
              <div className="space-y-3">
                <textarea
                  rows={3}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Type your complaint here..."
                  className="w-full p-3 bg-white text-black border-2 border-black text-sm font-semibold"
                />
                <button
                  onClick={() => runExtraction(transcript)}
                  disabled={!transcript.trim()}
                  className="awaaz-btn w-full py-3 bg-[#f5a623] text-black text-sm"
                >
                  Continue →
                </button>
              </div>
            )}

            <div className="space-y-3">
              {isRecording ? (
                <button onClick={finishRecording} className="awaaz-btn w-full py-3.5 bg-[#f5a623] text-black text-base">
                  ⏹ {t.stopBtn}
                </button>
              ) : (
                <button onClick={startRecording} className="awaaz-btn w-full py-3 bg-[#f5a623] text-black text-sm">
                  🎤 Speak Again
                </button>
              )}
              <button
                onClick={() => {
                  stopMedia();
                  setStep("home");
                }}
                className="awaaz-btn w-full py-3 bg-[#0b162c] text-white border-white text-sm"
              >
                ✕ Cancel
              </button>
            </div>
          </div>
        )}

        {/* STEP 3b: LOADING */}
        {step === "loading" && (
          <div className="max-w-md mx-auto awaaz-card p-8 text-center space-y-4">
            <div className="w-12 h-12 mx-auto border-4 border-black border-t-[#f5a623] rounded-full animate-spin" />
            <h2 className="text-2xl font-black">Writing down your words...</h2>
            <p className="text-sm text-slate-600 font-medium">
              Understanding your complaint and finding the right department.
            </p>
          </div>
        )}

        {/* STEP 5: CLARIFYING QUESTION (Deep Navy) */}
        {step === "clarify" && draft && (
          <div className="max-w-md mx-auto awaaz-card-dark p-6 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase text-slate-300">
                Question {questionsAsked + 1} of {Math.min(3, questionsAsked + draft.missing_fields.length)}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className={`h-2 ${i <= questionsAsked ? "bg-[#f5a623]" : "bg-slate-600"}`}
                  />
                ))}
              </div>
            </div>

            <h2 className="text-2xl font-black leading-snug">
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
              placeholder="e.g. Ward 12, Rampur or 4 days"
              className="w-full p-3.5 bg-white text-black border-3 border-black text-base font-bold"
            />

            <div className="grid grid-cols-2 gap-3">
              <button onClick={submitClarification} className="awaaz-btn py-3.5 bg-[#f5a623] text-black text-sm">
                Next →
              </button>
              <button
                onClick={() => goToReview(draft)}
                className="awaaz-btn py-3.5 bg-white text-black text-sm"
              >
                Skip
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: REVIEW CASE CARD */}
        {step === "review" && draft && (
          <div className="max-w-md mx-auto awaaz-card p-6 space-y-5">
            <div className="flex items-center justify-between border-b-2 border-black pb-3">
              <h2 className="text-2xl font-black">Is this correct?</h2>
              {draft.needs_human_review && (
                <span className="px-2 py-1 bg-[#fef3c7] border-2 border-black text-[10px] font-black uppercase">
                  Human Review
                </span>
              )}
            </div>

            {draft.secondary_department && (
              <div className="p-3 bg-[#fef3c7] border-2 border-black space-y-2">
                <p className="text-xs font-black uppercase">Two departments could apply. Choose one:</p>
                <div className="grid grid-cols-2 gap-2">
                  {[draft.department, draft.secondary_department].map((dept) => (
                    <button
                      key={dept}
                      onClick={() => setDraft({ ...draft, department: dept, secondary_department: null })}
                      className="awaaz-btn p-2 bg-white text-black text-xs"
                    >
                      {dept}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              {[
                { label: "Problem", key: "category_label", val: draft.category_label },
                { label: "Location", key: "location", val: draft.location },
                { label: "How long", key: "duration", val: draft.duration },
                { label: "Department", key: "department", val: draft.department },
                { label: "Urgency", key: "urgency", val: draft.urgency },
              ].map((item) => {
                const ok = Boolean(item.val && item.val !== "Not specified");
                return (
                  <div
                    key={item.key}
                    className={`p-2.5 border-2 border-black ${ok ? "bg-[#ecfdf5]" : "bg-[#fef3c7]"}`}
                  >
                    <div className="flex justify-between text-[10px] font-black uppercase text-slate-600">
                      <span>{item.label}</span>
                      <span>{ok ? "✓ Confirmed" : "⚠ Needs Checking"}</span>
                    </div>
                    <input
                      value={item.val}
                      onChange={(e) => setDraft({ ...draft, [item.key]: e.target.value })}
                      className="w-full bg-transparent font-black text-base text-black focus:outline-none mt-0.5"
                    />
                  </div>
                );
              })}
            </div>

            <p className="text-xs font-bold text-slate-700">{t.confirmPrompt}</p>

            <div className="space-y-3">
              <button
                onClick={confirmAndCreateCase}
                className="awaaz-btn w-full py-3.5 bg-[#f5a623] text-black text-base"
              >
                ✓ Yes, Create Case
              </button>
              <button onClick={startRecording} className="awaaz-btn w-full py-3 bg-white text-black text-sm">
                ✎ No, Re-record
              </button>
            </div>
          </div>
        )}

        {/* STEP 7: CASE CREATED (Emerald + Receipt Ticket) */}
        {step === "created" && draft && (
          <div className="max-w-md mx-auto border-3 border-black bg-[#14532d] text-white p-6 space-y-5 shadow-[6px_6px_0_#000]">
            <div className="text-center space-y-2">
              <span className="inline-flex w-12 h-12 rounded-full bg-[#86efac] text-black font-black text-xl items-center justify-center border-2 border-black">
                ✓
              </span>
              <h2 className="text-xl font-black">Your complaint has been recorded.</h2>
            </div>

            {/* Receipt Ticket */}
            <div className="awaaz-ticket text-black p-4 space-y-2 text-center">
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-600">
                Official Grievance Ticket
              </p>
              <p className="text-3xl font-black font-mono tracking-wider">{createdCode}</p>
              <div className="border-t-2 border-dashed border-black pt-2 text-left text-xs space-y-1 font-bold">
                <p>Department: {draft.department}</p>
                <p>Location: {draft.location || "Not specified"}</p>
                <p>Expected Reply: {draft.expected_resolution}</p>
              </div>
              <button
                onClick={() => speakCaseCode(createdCode, t.speechLang)}
                className="awaaz-btn w-full mt-2 py-2 bg-[#0b162c] text-white text-xs"
              >
                🔊 Reading ID Aloud
              </button>
            </div>

            <div className="space-y-3">
              <Link
                href={`/status?code=${createdCode}`}
                className="awaaz-btn block w-full py-3.5 bg-[#f5a623] text-black text-center text-sm"
              >
                🔍 {t.checkStatusBtn}
              </Link>
              <button
                onClick={() => setStep("home")}
                className="awaaz-btn w-full py-3 bg-[#0b162c] text-white text-sm"
              >
                🎤 File Another Complaint
              </button>
            </div>
          </div>
        )}

        {/* STEP 10: EMERGENCY 112 */}
        {step === "emergency" && (
          <div className="max-w-md mx-auto awaaz-card-dark p-6 space-y-4 text-center">
            <div className="bg-[#991b1b] border-2 border-black p-4">
              <h2 className="text-xl font-black text-white">
                ⚠ If there is immediate danger, call emergency services now.
              </h2>
            </div>
            <a href="tel:112" className="awaaz-btn block w-full py-4 bg-[#b91c1c] text-white text-lg">
              📞 CALL 112 · EMERGENCY
            </a>
            <a href="tel:100" className="awaaz-btn block w-full py-3 bg-black text-white text-sm">
              📞 CALL POLICE · 100
            </a>
            <a href="tel:101" className="awaaz-btn block w-full py-3 bg-black text-white text-sm">
              📞 CALL FIRE · 101
            </a>
            <a href="tel:108" className="awaaz-btn block w-full py-3 bg-black text-white text-sm">
              📞 CALL AMBULANCE · 108
            </a>
            <button onClick={() => setStep("home")} className="awaaz-btn w-full py-3 bg-white text-black text-xs">
              I am safe. Continue my complaint
            </button>
          </div>
        )}
      </div>
    </div>
  );
}