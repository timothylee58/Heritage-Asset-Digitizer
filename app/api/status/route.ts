import { NextResponse } from "next/server";

export async function GET() {
  const configured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0,
  );
  return NextResponse.json({
    serverKeyConfigured: configured,
    supportedModels: [
      "gemini-4-hydrogen",
      "gemini-4-carbon",
      "gemini-decision-1",
      "gemini-nano-banana-2.1",
    ],
  });
}
