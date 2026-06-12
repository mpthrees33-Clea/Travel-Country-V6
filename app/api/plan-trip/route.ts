import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT, userPromptFor } from "@/lib/prompts/plan-trip";
import { NOTE_SYSTEM_PROMPT, notePromptFor } from "@/lib/prompts/outfitter-note";
import { fallbackParse } from "@/lib/fallback-parser";
import { getTripWeather, seasonFromDate } from "@/lib/weather";
import { TripParams, Activity, TripWeather } from "@/lib/trip-schema";

export const runtime = "nodejs";

const MODEL = "claude-sonnet-4-5-20250929";

async function parseWithClaude(freeform: string): Promise<Partial<TripParams> | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  try {
    const client = new Anthropic({ apiKey });
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 400,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" }
        }
      ] as any,
      messages: [
        { role: "user", content: userPromptFor(freeform) }
      ]
    });
    const block = res.content[0];
    if (block.type !== "text") return null;
    const text = block.text.trim();
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    return JSON.parse(match[0]);
  } catch (e) {
    console.error("Claude parse failed:", e);
    return null;
  }
}

async function outfitterNote(
  params: Partial<TripParams>,
  weather: TripWeather | null
): Promise<string | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  try {
    const client = new Anthropic({ apiKey });
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 150,
      system: NOTE_SYSTEM_PROMPT,
      messages: [{ role: "user", content: notePromptFor(params as TripParams, weather) }]
    });
    const block = res.content[0];
    return block.type === "text" ? block.text.trim() : null;
  } catch (e) {
    console.error("Outfitter note failed:", e);
    return null;
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const freeform: string = body.freeform ?? "";
  const overrides: Partial<TripParams> = body.overrides ?? {};

  let parsed: Partial<TripParams> | null = null;
  if (freeform.trim().length > 0) {
    parsed = await parseWithClaude(freeform);
    if (!parsed) parsed = fallbackParse(freeform);
  }

  // Compose: explicit UI inputs win over the parse.
  const merged: Partial<TripParams> = {
    ...(parsed ?? {}),
    ...overrides,
    conditions: dedupe([...(parsed?.conditions ?? []), ...(overrides.conditions ?? [])])
  };

  // Weather: adds conditions and fills season, but never overrides a user chip.
  let weather: TripWeather | null = null;
  let weatherStatus: "forecast" | "climate" | "unavailable" | "skipped" = "skipped";
  if (merged.destination && merged.dates?.start) {
    weather = await getTripWeather(merged.destination, merged.dates);
    if (weather) {
      weatherStatus = weather.kind;
      merged.conditions = dedupe([
        ...(merged.conditions ?? []),
        ...weather.summary.derivedConditions
      ]);
      if (!overrides.season) merged.season = weather.summary.derivedSeason;
    } else {
      weatherStatus = "unavailable";
    }
  }
  if (!merged.season && merged.dates?.start) {
    merged.season = seasonFromDate(merged.dates.start);
  }

  if (!merged.activity) {
    merged.activity = "hike-backpack" as Activity;
  }
  if (freeform) merged.freeform = freeform;

  const note = (await outfitterNote(merged, weather)) ?? weather?.summary.text ?? "";

  return NextResponse.json({
    params: merged,
    weather,
    note,
    weatherStatus,
    source: parsed && process.env.ANTHROPIC_API_KEY ? "ai" : freeform ? "fallback" : "filters"
  });
}

function dedupe<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}
