import { NextRequest, NextResponse } from "next/server";
import { formatUnderstood } from "@/lib/data";
import {
  buildGeminiSystemPrompt,
  parseRuleBased,
  validateParsedPayload,
} from "@/lib/parser";
import type { ScheduleConfig } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let message = "";
  let config: ScheduleConfig | undefined;

  try {
    const body = (await req.json()) as {
      message?: unknown;
      config?: ScheduleConfig;
    };
    if (typeof body?.message === "string") {
      message = body.message.trim();
    }
    if (body?.config && typeof body.config === "object") {
      config = body.config;
    }
  } catch (err) {
    console.error("[ClassRescue /api/parse] Invalid JSON body:", err);
    return NextResponse.json(
      {
        outages: [],
        clarify: null,
        understood: null,
        error: "Invalid JSON request body. Expected { message: string }.",
      },
      { status: 400 }
    );
  }

  if (!message) {
    return NextResponse.json(
      {
        outages: [],
        clarify:
          'Describe what changed — for example: "Patil sir is on leave after 11" or "Lab 2 PCs are down today".',
        understood: null,
        source: "fallback",
      },
      { status: 200 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

  const attachUnderstood = <T extends { outages: Parameters<typeof formatUnderstood>[0] }>(
    payload: T,
    fallbackReason?: string
  ) => ({
    ...payload,
    understood:
      payload.outages.length > 0 ? formatUnderstood(payload.outages) : null,
    ...(fallbackReason ? { fallbackReason } : {}),
  });

  if (!apiKey) {
    const reason =
      "GEMINI_API_KEY is not set in .env.local or server environment";
    console.warn(`[ClassRescue /api/parse] Falling back to rule parser: ${reason}`);
    const fallback = parseRuleBased(message, config);
    return NextResponse.json(attachUnderstood(fallback, reason), { status: 200 });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildGeminiSystemPrompt(config) }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: message }],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      const reason = `Gemini API returned HTTP ${res.status}`;
      console.error(
        `[ClassRescue /api/parse] ${reason} (model=${model}): ${errBody.slice(0, 400)}`
      );
      const fallback = parseRuleBased(message, config);
      return NextResponse.json(attachUnderstood(fallback, reason), { status: 200 });
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      const reason = "Gemini returned an empty response";
      console.error(
        `[ClassRescue /api/parse] ${reason} (model=${model})`,
        JSON.stringify(data).slice(0, 400)
      );
      const fallback = parseRuleBased(message, config);
      return NextResponse.json(attachUnderstood(fallback, reason), { status: 200 });
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsedJson = JSON.parse(cleaned) as unknown;
    const validated = validateParsedPayload(parsedJson, message, "gemini", config);
    return NextResponse.json(attachUnderstood(validated), { status: 200 });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    const reason =
      err instanceof Error && err.name === "AbortError"
        ? "Gemini request timed out after 8s"
        : `Gemini request failed: ${detail}`;
    console.error(`[ClassRescue /api/parse] ${reason}`);
    const fallback = parseRuleBased(message, config);
    return NextResponse.json(attachUnderstood(fallback, reason), { status: 200 });
  } finally {
    clearTimeout(timeout);
  }
}
