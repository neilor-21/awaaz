import { NextRequest, NextResponse } from "next/server";
import { createCase, getCaseByCode, listCases, updateCaseStatus } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");

  if (code) {
    const found = getCaseByCode(code);
    if (!found) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }
    return NextResponse.json({ case: found });
  }

  const cases = listCases({
    department: searchParams.get("department") || undefined,
    urgency: searchParams.get("urgency") || undefined,
    status: searchParams.get("status") || undefined,
  });
  return NextResponse.json({ cases });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const created = createCase({
      transcript: body.transcript || "",
      language: body.language || "en",
      category: body.category || "other",
      department: body.department || "Citizen Grievance Cell",
      location: body.location || "Not specified",
      duration: body.duration || "Not specified",
      urgency: body.urgency || "medium",
      confidence: Number(body.confidence ?? 0.8),
      needs_human_review: Boolean(body.needs_human_review),
      emergency: Boolean(body.emergency),
      expected_resolution: body.expected_resolution || "3–5 days",
    });
    return NextResponse.json({ case: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not create case" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { case_code, status, note } = await req.json();
    const updated = updateCaseStatus(case_code, status, note);
    if (!updated) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }
    return NextResponse.json({ case: updated });
  } catch {
    return NextResponse.json({ error: "Could not update case" }, { status: 400 });
  }
}