"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { CaseRecord } from "@/lib/db";
import { CATEGORIES, type CaseStatus } from "@/lib/taxonomy";

export default function AdminPage() {
  const [unlocked, setUnlocked] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [authError, setAuthError] = useState("");

  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [department, setDepartment] = useState("all");
  const [urgency, setUrgency] = useState("all");
  const [status, setStatus] = useState("all");

  useEffect(() => {
    if (!unlocked) return;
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
  }, [unlocked, department, urgency, status]);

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

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#f6f7f9] text-[#0b162c] flex items-center justify-center px-4">
        <div className="awaaz-card p-6 w-full max-w-sm space-y-4">
          <h1 className="text-2xl font-black">Officer Login</h1>
          <p className="text-xs font-bold text-slate-600">
            Enter officer passcode to view all citizen complaints. (Demo passcode: <code>awaaz2026</code>)
          </p>
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="Enter passcode"
            className="w-full p-3 border-2 border-black text-sm font-bold bg-white"
          />
          {authError && <p className="text-xs font-bold text-red-700">{authError}</p>}
          <button
            onClick={() => {
              if (passcode === "awaaz2026") setUnlocked(true);
              else setAuthError("Incorrect passcode. Try awaaz2026.");
            }}
            className="awaaz-btn w-full py-3 bg-[#f5a623] text-black text-sm"
          >
            Unlock Dashboard
          </button>
          <Link href="/" className="block text-center text-xs font-bold underline">
            ← Back to Citizen View
          </Link>
        </div>
      </div>
    );
  }

  const departments = Array.from(new Set(CATEGORIES.map((c) => c.department)));
  const pendingCount = cases.filter((c) => c.status !== "resolved").length;
  const resolvedCount = cases.filter((c) => c.status === "resolved").length;
  const reviewCount = cases.filter((c) => c.needs_human_review).length;

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-[#0b162c] px-4 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="Awaaz" className="h-9 w-auto object-contain" width={36} height={36} />
            <h1 className="text-2xl font-black">Awaaz · Case Dashboard</h1>
          </div>
          <Link href="/" className="awaaz-btn px-4 py-2 bg-white text-black text-xs">
            ← Citizen View
          </Link>
        </div>

        {/* 5 KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { num: cases.length, label: "Total cases" },
            { num: pendingCount, label: "Pending" },
            { num: resolvedCount, label: "Resolved" },
            { num: "3 h 20 min", label: "Avg. first response" },
            { num: reviewCount, label: "Needs human review" },
          ].map((kpi) => (
            <div key={kpi.label} className="awaaz-card p-3.5">
              <p className="text-2xl font-black">{kpi.num}</p>
              <p className="text-xs font-bold text-slate-600">{kpi.label}</p>
            </div>
          ))}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="awaaz-card p-2.5 text-sm font-bold"
          >
            <option value="all">Department: All</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={urgency}
            onChange={(e) => setUrgency(e.target.value)}
            className="awaaz-card p-2.5 text-sm font-bold"
          >
            <option value="all">Urgency: All</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="emergency">Emergency</option>
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="awaaz-card p-2.5 text-sm font-bold"
          >
            <option value="all">Status: All</option>
            <option value="received">Received</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="reopened">Reopened</option>
          </select>
        </div>

        {/* Cases Table */}
        <div className="awaaz-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-black bg-slate-100 text-xs font-black uppercase">
                <th className="p-3">Case ID</th>
                <th className="p-3">Category</th>
                <th className="p-3">Location</th>
                <th className="p-3">Lang</th>
                <th className="p-3">Urgency</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => (
                <tr
                  key={c.case_code}
                  className={`border-b border-slate-300 ${
                    c.emergency || c.urgency === "emergency" ? "bg-[#fee2e2]" : ""
                  }`}
                >
                  <td className="p-3 font-mono font-black">{c.case_code}</td>
                  <td className="p-3 font-bold">{c.category.replace("_", " ")}</td>
                  <td className="p-3">{c.location}</td>
                  <td className="p-3 uppercase font-bold">{c.language}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 border-2 border-black bg-white text-xs font-black uppercase">
                      {c.urgency}
                    </span>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 border-2 border-black text-xs font-black uppercase ${
                        c.status === "resolved"
                          ? "bg-[#dcfce7]"
                          : c.needs_human_review
                          ? "bg-[#fef3c7]"
                          : "bg-white"
                      }`}
                    >
                      {c.needs_human_review ? "Needs Human Review" : c.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="p-3">
                    {c.status === "received" && (
                      <button
                        onClick={() => advanceStatus(c, "assigned")}
                        className="awaaz-btn px-2.5 py-1 bg-[#f5a623] text-black text-[10px]"
                      >
                        Assign
                      </button>
                    )}
                    {c.status === "assigned" && (
                      <button
                        onClick={() => advanceStatus(c, "in_progress")}
                        className="awaaz-btn px-2.5 py-1 bg-[#f5a623] text-black text-[10px]"
                      >
                        In Progress
                      </button>
                    )}
                    {c.status === "in_progress" && (
                      <button
                        onClick={() => advanceStatus(c, "resolved")}
                        className="awaaz-btn px-2.5 py-1 bg-[#86efac] text-black text-[10px]"
                      >
                        Resolve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {cases.length === 0 && <p className="text-center p-6 font-bold">No cases match these filters.</p>}
        </div>
      </div>
    </div>
  );
}