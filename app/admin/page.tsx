"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { CaseRecord } from "@/lib/db";
import { CATEGORIES, type CaseStatus } from "@/lib/taxonomy";

export default function AdminPage() {
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [department, setDepartment] = useState("all");
  const [urgency, setUrgency] = useState("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    let cancelled = false;

    async function fetchCases() {
      const params = new URLSearchParams();
      if (department !== "all") params.set("department", department);
      if (urgency !== "all") params.set("urgency", urgency);
      if (status !== "all") params.set("status", status);

      const res = await fetch(`/api/cases?${params.toString()}`);
      if (!cancelled && res.ok) {
        const data = await res.json();
        setCases(data.cases);
      }
    }

    fetchCases();
    return () => {
      cancelled = true;
    };
  }, [department, urgency, status]);

  async function advanceStatus(c: CaseRecord, nextStatus: CaseStatus) {
    await fetch("/api/cases", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ case_code: c.case_code, status: nextStatus }),
    });
    const params = new URLSearchParams();
    if (department !== "all") params.set("department", department);
    if (urgency !== "all") params.set("urgency", urgency);
    if (status !== "all") params.set("status", status);
    const res = await fetch(`/api/cases?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setCases(data.cases);
    }
  }

  const departments = Array.from(new Set(CATEGORIES.map((c) => c.department)));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 px-4 py-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-teal-900">Awaaz Admin Dashboard</h1>
            <p className="text-sm text-slate-600">Grievance queue by department, urgency, and status</p>
          </div>
          <Link href="/" className="px-4 py-2 rounded-xl bg-teal-800 text-white text-sm font-bold">
            ← Citizen View
          </Link>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="p-2.5 rounded-xl border border-slate-300 text-sm"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={urgency}
            onChange={(e) => setUrgency(e.target.value)}
            className="p-2.5 rounded-xl border border-slate-300 text-sm"
          >
            <option value="all">All Urgencies</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="emergency">Emergency</option>
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="p-2.5 rounded-xl border border-slate-300 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="received">Received</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="reopened">Reopened</option>
          </select>
        </div>

        <div className="space-y-3">
          {cases.map((c) => (
            <div key={c.case_code} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-extrabold text-teal-900">{c.case_code}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-xs font-bold uppercase">
                    {c.urgency}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-900 text-xs font-bold uppercase">
                    {c.status.replace("_", " ")}
                  </span>
                  {c.needs_human_review && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                      Human Review
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500">Lang: {c.language.toUpperCase()}</span>
              </div>

              <p className="text-sm font-semibold text-slate-800">{c.department} — {c.location}</p>
              <p className="text-sm text-slate-600">“{c.transcript}”</p>

              <div className="flex gap-2 pt-1">
                {c.status === "received" && (
                  <button
                    onClick={() => advanceStatus(c, "assigned")}
                    className="px-3 py-1.5 rounded-lg bg-teal-800 text-white text-xs font-bold"
                  >
                    Mark Assigned
                  </button>
                )}
                {c.status === "assigned" && (
                  <button
                    onClick={() => advanceStatus(c, "in_progress")}
                    className="px-3 py-1.5 rounded-lg bg-teal-800 text-white text-xs font-bold"
                  >
                    Mark In Progress
                  </button>
                )}
                {c.status === "in_progress" && (
                  <button
                    onClick={() => advanceStatus(c, "resolved")}
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                  >
                    Mark Resolved
                  </button>
                )}
              </div>
            </div>
          ))}
          {cases.length === 0 && (
            <p className="text-center text-slate-500 py-8">No cases match these filters.</p>
          )}
        </div>
      </div>
    </div>
  );
}