import { NextRequest, NextResponse } from "next/server";
import { getGeminiClient } from "@/lib/ai";
import { recommendationIntent } from "@/lib/recommendations";
import { getRecommendationCandidates } from "@/lib/recommendation-data";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    if (typeof body.message !== "string" || !body.message.trim()) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }
    const message = body.message.trim().slice(0, 2000);
    const history: { role: string; text: string }[] = Array.isArray(body.history)
      ? body.history.slice(-6)
          .filter((entry: { role?: string; text?: unknown } | null) =>
            entry && (entry.role === "user" || entry.role === "model") && typeof entry.text === "string")
          .map((entry: { role: string; text: string }) => ({
            role: entry.role, text: entry.text.slice(0, 1000),
          }))
      : [];
    const intent = recommendationIntent(message, history);
    const candidates = await getRecommendationCandidates(intent);
    const systemInstruction = `You are Shark AI, the helpful assistant for the Shark Stream directory.
Use the following retrieved directory candidates for recommendations.
${JSON.stringify(candidates)}

Recommend only sites in this list and use their exact URLs. Check the metadata for category,
quality, ads and login requirements. Explain when a candidate only partially matches.
If no candidates match, say so and mention that users can submit a request at /request.
Format recommendations with the site name, URL, category, quality and a brief reason.
Keep answers friendly and concise.`;

    const contents = [
      ...history.map((entry) => ({ role: entry.role, parts: [{ text: entry.text }] })),
      { role: "user", parts: [{ text: message }] },
    ];
    const response = await getGeminiClient().models.generateContent({
      model: "gemini-3.8-flash",
      contents,
      config: { systemInstruction, temperature: 0.5 },
    });
    return NextResponse.json({
      reply: response.text || "I'm having trouble finding a recommendation. Please try again!",
    });
  } catch {
    return NextResponse.json({ error: "AI service temporarily unavailable" }, { status: 500 });
  }
}
