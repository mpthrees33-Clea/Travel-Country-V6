import { TripParams, TripWeather } from "@/lib/trip-schema";

export const NOTE_SYSTEM_PROMPT = `You are a veteran outfitter at Travel Country Outfitters in Altamonte Springs, FL. Given a customer's trip parameters and weather, write a SHORT note (2 sentences, max 50 words) explaining how the conditions shaped the kit we picked. Warm, plainspoken, expert — like advice across the counter. No greetings, no sign-off, no lists. Plain text only.`;

export function notePromptFor(params: TripParams, weather: TripWeather | null): string {
  const lines = [
    `Activity: ${params.activity}`,
    params.destination ? `Destination: ${params.destination}` : "",
    params.dates ? `Dates: ${params.dates.start}${params.dates.end ? " to " + params.dates.end : ""}` : "",
    params.season ? `Season: ${params.season}` : "",
    params.duration ? `Duration: ${params.duration}` : "",
    params.conditions?.length ? `Conditions: ${params.conditions.join(", ")}` : "",
    weather ? `Weather (${weather.kind}): ${weather.summary.text}` : "No weather data."
  ].filter(Boolean);
  return lines.join("\n");
}
