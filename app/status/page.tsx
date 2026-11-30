"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { CaseRecord } from "@/lib/db";
import { LANGUAGES } from "@/lib/i18n";
import { speakText } from "@/lib/speech";

const STEPS = ["received", "assigned", "in_progress", "resolved"] as const;
type CaseWithPhone = CaseRecord & { phone?: string };

function StatusContent() {
  const params = useSearchParams();
  const [code, setCode] = useState(params.get("code") || "");
  const [phone, setPhone] = useState(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("awaaz_phone") || "";
  });
  const [record, setRecord] = useState<CaseRecord | null>(null);
  const [myCases] = useState<CaseWithPhone[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(localStorage.getItem("awaaz_my_cases") || "[]");
    } catch {
      return [];
    }
  });
  const [error, setError] = useState("");
  const [closureMsg, setClosureMsg] = useState("");

  function handlePhoneChange(val: string) {
    setPhone(val);
    localStorage.setItem("awaaz_phone", val);
  }

  const filteredMyCases = phone.trim()
    ? myCases.filter((c) => (c.phone || "").trim() === phone.trim())
    : myCases;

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
    setError(`No complaint found with ID "${clean}".`);
  }

  async function handleClosure(fixed: boolean) {
    if (!record) return;
    if (fixed) {
      setClosureMsg("Thank you! Your complaint remains closed.");
      speakText("Thank you for confirming.", LANGUAGES[record.language]?.speechLang || "en-IN");
      return;
    }
    const res = await fetch("/api/cases", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        case_code: record.case_code,
        status: "reopened",
        note: "Citizen reported issue not fixed; reopened and escalated",
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setRecord(data.case);
      setClosureMsg("We have reopened this case and escalated it.");
      speakText("Your case has been reopened and escalated.", LANGUAGES[record.language]?.speechLang || "en-IN");
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#0b162c] flex flex-col items-center px-4 py-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black">Check your case</h1>
          <Link href="/" className="awaaz-btn bg-white px-3 py-1.5 text-xs">
            ← Home
          </Link>
        </div>

        <div className="awaaz-card p-5 space-y-4">
          <div className="space-y-1">
            <label className="text-[11px] font-black uppercase text-slate-600">
              Your Mobile Number (to filter your complaints)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="e.g. 9876543210"
              className="w-full p-2.5 border-2 border-black text-sm font-bold bg-white"
            />
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="AWZ-2026-000101"
              className="flex-1 p-3 border-2 border-black text-sm font-mono font-bold bg-white"
            />
            <button onClick={() => lookupCase(code)} className="awaaz-btn px-4 py-3 bg-[#f5a623] text-black text-xs">
              Check
            </button>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="font-bold text-slate-600 self-center">Demo IDs:</span>
            {["AWZ-2026-000101", "AWZ-2026-000103"].map((id) => (
              <button
                key={id}
                onClick={() => {
                  setCode(id);
                  lookupCase(id);
                }}
                className="px-2.5 py-1 border-2 border-black bg-slate-100 font-mono font-bold"
              >
                {id}
              </button>
            ))}
          </div>

          {filteredMyCases.length > 0 && (
            <div className="pt-2 border-t-2 border-black space-y-1.5">
              <p className="text-xs font-black uppercase">My Complaints</p>
              {filteredMyCases.slice(0, 3).map((c) => (
                <button
                  key={c.case_code}
                  onClick={() => {
                    setCode(c.case_code);
                    lookupCase(c.case_code);
                  }}
                  className="w-full text-left p-2 border-2 border-black bg-[#ecfdf5] text-xs font-bold"
                >
                  {c.case_code} — {c.department}
                </button>
              ))}
            </div>
          )}

          {error && <p className="p-3 border-2 border-black bg-[#fee2e2] text-xs font-bold">{error}</p>}
        </div>

        {record && (
          <div className="awaaz-card p-5 space-y-4">
            <div className="flex justify-between items-center border-b-2 border-black pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase text-slate-500">Case ID</p>
                <h2 className="text-xl font-black font-mono">{record.case_code}</h2>
              </div>
              <span className="px-3 py-1 border-2 border-black bg-[#fef3c7] text-xs font-black uppercase">
                {record.status.replace("_", " ")}
              </span>
            </div>

            <div className="text-xs space-y-1 font-bold">
              <p>Department: {record.department}</p>
              <p>Location: {record.location}</p>
              <p>Urgency: {record.urgency.toUpperCase()}</p>
            </div>

            <div className="space-y-2">
              {STEPS.map((st) => {
                const ev = record.events.find((e) => e.status === st);
                return (
                  <div
                    key={st}
                    className={`p-2.5 border-2 border-black ${ev ? "bg-[#ecfdf5]" : "bg-slate-100 opacity-60"}`}
                  >
                    <p className="font-black text-xs uppercase">{st.replace("_", " ")}</p>
                    {ev && <p className="text-xs font-medium">{ev.note}</p>}
                  </div>
                );
              })}
            </div>

            <button
              onClick={() =>
                speakText(
                  `Case ${record.case_code} is ${record.status.replace("_", " ")} with ${record.department}.`,
                  LANGUAGES[record.language]?.speechLang || "en-IN"
                )
              }
              className="awaaz-btn w-full py-3 bg-[#f5a623] text-black text-sm"
            >
              🔊 Hear Status
            </button>
          </div>
        )}

        {record && record.status === "resolved" && (
          <div className="awaaz-card-dark p-5 space-y-3">
            <p className="text-xs font-bold uppercase text-slate-300">✓ CASE {record.case_code}</p>
            <h3 className="text-2xl font-black">
              {LANGUAGES[record.language]?.closureQuestion || "Was your problem fixed?"}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => handleClosure(true)} className="awaaz-btn py-3 bg-[#86efac] text-black text-sm">
                ✓ YES
              </button>
              <button onClick={() => handleClosure(false)} className="awaaz-btn py-3 bg-[#1e293b] text-white text-sm">
                ✕ NO
              </button>
            </div>
            {closureMsg && <p className="text-xs font-bold text-[#fde68a]">{closureMsg}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function StatusPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center font-bold">Loading status...</div>}>
      <StatusContent />
    </Suspense>
  );
}