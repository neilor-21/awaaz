"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { CaseRecord } from "@/lib/db";
import { LANGUAGES } from "@/lib/i18n";
import { speakText } from "@/lib/speech";

const STEPS = ["received", "assigned", "in_progress", "resolved"] as const;

function StatusContent() {
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("code") || "");
  const [record, setRecord] = useState<CaseRecord | null>(null);
  const [myCases] = useState<CaseRecord[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("awaaz_my_cases") || "[]");
    } catch {
      return [];
    }
  });
  const [error, setError] = useState("");
  const [closureMsg, setClosureMsg] = useState("");

  useEffect(() => {
    const initial = params.get("code");
    if (!initial) return;
    let cancelled = false;

    async function fetchInitial() {
      const res = await fetch(`/api/cases?code=${encodeURIComponent(initial!.trim())}`);
      if (!cancelled && res.ok) {
        const data = await res.json();
        const c: CaseRecord = data.case;
        setRecord(c);
        const speechLang = LANGUAGES[c.language]?.speechLang || "en-IN";
        speakText(`Case ${c.case_code} is currently ${c.status.replace("_", " ")} with ${c.department}.`, speechLang);
        if (c.status === "resolved") {
          speakText(LANGUAGES[c.language]?.closureQuestion || "Was your problem fixed? Say yes or no.", speechLang);
        }
      }
    }

    fetchInitial();
    return () => {
      cancelled = true;
    };
  }, [params]);

  async function lookupCase(targetCode: string) {
    const clean = targetCode.trim();
    if (!clean) return;
    setError("");
    setClosureMsg("");

    const res = await fetch(`/api/cases?code=${encodeURIComponent(clean)}`);
    if (res.ok) {
      const data = await res.json();
      const c: CaseRecord = data.case;
      setRecord(c);
      const speechLang = LANGUAGES[c.language]?.speechLang || "en-IN";
      speakText(`Case ${c.case_code} is currently ${c.status.replace("_", " ")} with ${c.department}.`, speechLang);
      if (c.status === "resolved") {
        speakText(LANGUAGES[c.language]?.closureQuestion || "Was your problem fixed? Say yes or no.", speechLang);
      }
      return;
    }

    const local = myCases.find((m) => m.case_code.toUpperCase() === clean.toUpperCase());
    if (local) {
      setRecord(local);
      return;
    }

    setRecord(null);
    setError(`No complaint found with ID "${clean}". Check the code and try again.`);
  }

  async function handleClosure(fixed: boolean) {
    if (!record) return;
    if (fixed) {
      setClosureMsg("Thank you for confirming. Your complaint remains closed.");
      speakText("Thank you for confirming.", LANGUAGES[record.language]?.speechLang || "en-IN");
      return;
    }
    const res = await fetch("/api/cases", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        case_code: record.case_code,
        status: "reopened",
        note: "Citizen reported issue not fixed; reopened and escalated to human reviewer",
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setRecord(data.case);
      setClosureMsg("Case reopened and escalated to a human reviewer.");
      speakText("Your case has been reopened and escalated.", LANGUAGES[record.language]?.speechLang || "en-IN");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold text-teal-900">Check Status</h1>
          <Link href="/" className="text-sm font-bold text-teal-800 underline">
            ← Home
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter Case ID (e.g. AWZ-2026-000101)"
              className="flex-1 p-3 rounded-xl border-2 border-slate-300 text-base font-mono"
            />
            <button
              onClick={() => lookupCase(code)}
              className="px-4 py-3 rounded-xl bg-teal-800 text-white font-bold"
            >
              Check
            </button>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="text-slate-500 self-center">Try demo IDs:</span>
            {["AWZ-2026-000101", "AWZ-2026-000103"].map((id) => (
              <button
                key={id}
                onClick={() => {
                  setCode(id);
                  lookupCase(id);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-mono font-semibold"
              >
                {id}
              </button>
            ))}
          </div>

          {myCases.length > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <p className="text-xs font-bold text-slate-600 uppercase">My Complaints</p>
              {myCases.slice(0, 3).map((c) => (
                <button
                  key={c.case_code}
                  onClick={() => {
                    setCode(c.case_code);
                    lookupCase(c.case_code);
                  }}
                  className="w-full text-left p-2 rounded-lg bg-teal-50 text-teal-950 text-sm font-semibold"
                >
                  {c.case_code} — {c.department}
                </button>
              ))}
            </div>
          )}

          {error && <p className="p-3 rounded-xl bg-red-50 text-red-800 text-sm font-medium">{error}</p>}
        </div>

        {record && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <p className="text-xs text-slate-500">Case ID</p>
                <h2 className="text-xl font-extrabold font-mono text-teal-900">{record.case_code}</h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-teal-100 text-teal-900 text-xs font-bold uppercase">
                {record.status.replace("_", " ")}
              </span>
            </div>

            <div className="text-sm space-y-1 text-slate-700">
              <p><strong>Department:</strong> {record.department}</p>
              <p><strong>Location:</strong> {record.location}</p>
              <p><strong>Urgency:</strong> {record.urgency}</p>
            </div>

            <div className="pt-2 space-y-2">
              <p className="text-xs font-bold uppercase text-slate-500">Timeline</p>
              {STEPS.map((st) => {
                const ev = record.events.find((e) => e.status === st);
                return (
                  <div
                    key={st}
                    className={`p-2.5 rounded-xl border ${
                      ev ? "border-emerald-500 bg-emerald-50" : "border-slate-200 bg-slate-50 opacity-60"
                    }`}
                  >
                    <p className="font-bold text-sm capitalize">{st.replace("_", " ")}</p>
                    {ev && <p className="text-xs text-slate-600">{ev.note}</p>}
                  </div>
                );
              })}
              {record.status === "reopened" && (
                <div className="p-2.5 rounded-xl border-2 border-red-500 bg-red-50">
                  <p className="font-bold text-sm text-red-900">Reopened &amp; Escalated</p>
                  <p className="text-xs text-red-800">Flagged for human reviewer follow-up.</p>
                </div>
              )}
            </div>

            {record.status === "resolved" && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                <p className="font-bold text-amber-950">
                  {LANGUAGES[record.language]?.closureQuestion || "Was your problem fixed? Say yes or no."}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleClosure(true)}
                    className="py-2.5 rounded-xl bg-emerald-700 text-white font-bold"
                  >
                    Yes, Fixed
                  </button>
                  <button
                    onClick={() => handleClosure(false)}
                    className="py-2.5 rounded-xl bg-red-600 text-white font-bold"
                  >
                    No, Reopen
                  </button>
                </div>
              </div>
            )}

            {closureMsg && (
              <p className="p-3 rounded-xl bg-slate-100 text-sm font-semibold text-slate-800">{closureMsg}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function StatusPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center">Loading status...</div>}>
      <StatusContent />
    </Suspense>
  );
}