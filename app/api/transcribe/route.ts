import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const apiKey = process.env.SARVAM_API_KEY || null;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as Blob | null;
    const language = (formData.get("language") as string) || "unknown";

    if (!file || file.size === 0) {
      return NextResponse.json(
        { error: "No audio file provided" },
        { status: 400 }
      );
    }

    if (!apiKey) {
      return NextResponse.json({
        mode: "mock",
        transcript: "",
        language,
        confidence: 0,
        provider: "mock",
        duration_seconds: 0,
        message: "Key not set: using demo / browser speech mode",
      });
    }

    // Call Sarvam STT with 1 retry
    const langMap: Record<string, string> = {
      hi: "hi-IN",
      ta: "ta-IN",
      bn: "bn-IN",
      en: "en-IN",
    };

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const sarvamForm = new FormData();
        sarvamForm.append("file", file, "recording.webm");
        sarvamForm.append("model", "saaras:v4");
        sarvamForm.append("mode", "transcribe");
        if (langMap[language]) {
          sarvamForm.append("language_code", langMap[language]);
        }

        const res = await fetch("https://api.sarvam.ai/speech-to-text", {
          method: "POST",
          headers: { "api-subscription-key": apiKey },
          body: sarvamForm,
          signal: AbortSignal.timeout(15000),
        });

        if (res.ok) {
          const data = await res.json();
          return NextResponse.json({
            mode: "live",
            transcript: data.transcript || "",
            language: data.language_code || language,
            confidence: 0.9,
            provider: "sarvam",
            duration_seconds: 0,
          });
        }
      } catch {
        if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
      }
    }

    return NextResponse.json({
      mode: "mock",
      transcript: "",
      language,
      confidence: 0,
      provider: "fallback",
      duration_seconds: 0,
      message: "Sarvam unavailable: using browser speech fallback",
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}