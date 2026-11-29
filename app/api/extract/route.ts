import { NextRequest, NextResponse } from "next/server";
import { CATEGORIES, EMERGENCY_KEYWORDS, type Urgency } from "@/lib/taxonomy";

function fallbackExtract(transcript: string) {
  const lower = transcript.toLowerCase();
  const isEmergency = EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw));

  const matched = CATEGORIES.filter(
    (c) => c.id !== "other" && c.keywords.some((kw) => lower.includes(kw))
  );

  const primary = matched[0] ?? CATEGORIES[CATEGORIES.length - 1];
  const secondary = matched[1] ?? null;

  // Extract location (ward / area / PIN)
  const wardMatch = transcript.match(/(?:ward|वार्ड|வார்டு|ওয়ার্ড)\s*\d+/i);
  const pinMatch = transcript.match(/\b\d{6}\b/);
  const location = wardMatch?.[0] || pinMatch?.[0] || "";

  // Extract duration
  const durMatch = transcript.match(/\b\d+\s*(?:day|days|week|weeks|month|months|दिन|दिनों|हफ्ते|महीने|நாள்|நாட்களாக|দিন|সপ্তাহ|মাস)\b/i);
  const duration = durMatch?.[0] || "";

  const missing_fields: string[] = [];
  if (!location) missing_fields.push("location");
  if (!duration) missing_fields.push("duration");

  let urgency: Urgency = "medium";
  if (isEmergency) urgency = "emergency";
  else if (primary.id === "water_supply" || primary.id === "electricity") urgency = "high";

  const confidence = primary.id === "other" ? 0.5 : 0.85;
  const needs_human_review = isEmergency || confidence < 0.6 || primary.id === "other";

  return {
    category: primary.id,
    category_label: primary.label,
    department: primary.department,
    secondary_department: secondary ? secondary.department : null,
    expected_resolution: primary.expectedResolution,
    location,
    duration,
    urgency,
    summary: transcript.slice(0, 140),
    missing_fields,
    confidence,
    needs_human_review,
    emergency: isEmergency,
    mode: "mock",
  };
}

export async function POST(req: NextRequest) {
  try {
    const { transcript = "", language = "en" } = await req.json();
    if (!transcript.trim()) {
      return NextResponse.json({ error: "Transcript is empty" }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY || null;
    const lower = transcript.toLowerCase();
    const keywordEmergency = EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw));

    if (geminiKey) {
      try {
        const prompt = `You are a civic grievance intake assistant for India.
Transcript (${language}): "${transcript}"
Categories: ${CATEGORIES.map((c) => `${c.id} (${c.department})`).join(", ")}.
Return ONLY valid JSON with keys: category, department, location, duration, urgency (low|medium|high|emergency), summary, missing_fields (array of "location"|"duration"|"urgency"), confidence (0-1), needs_human_review (boolean), emergency (boolean). Never invent missing facts.`;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json" },
            }),
            signal: AbortSignal.timeout(12000),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
          const parsed = JSON.parse(raw);
          const cat = CATEGORIES.find((c) => c.id === parsed.category) ?? CATEGORIES[CATEGORIES.length - 1];
          const emergency = Boolean(parsed.emergency) || keywordEmergency;
          const confidence = Math.min(1, Math.max(0, Number(parsed.confidence ?? 0.8)));

          return NextResponse.json({
            category: cat.id,
            category_label: cat.label,
            department: parsed.department || cat.department,
            secondary_department: null,
            expected_resolution: cat.expectedResolution,
            location: parsed.location || "",
            duration: parsed.duration || "",
            urgency: emergency ? "emergency" : parsed.urgency || "medium",
            summary: parsed.summary || transcript.slice(0, 140),
            missing_fields: Array.isArray(parsed.missing_fields) ? parsed.missing_fields : [],
            confidence,
            needs_human_review: Boolean(parsed.needs_human_review) || emergency || confidence < 0.6,
            emergency,
            mode: "gemini",
          });
        }
      } catch {
        // Fall through to deterministic extractor
      }
    }

    return NextResponse.json(fallbackExtract(transcript));
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}