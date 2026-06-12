/**
 * Trip weather via Open-Meteo (free, no API key).
 *
 * Trips starting within the forecast horizon get a real forecast; further-out
 * trips get the same calendar dates from last year's archive, presented as
 * "typical conditions" — never as a forecast. Every failure path returns null
 * so the caller can fall back to season-only logic.
 *
 * Set TC_WEATHER_FIXTURES=1 to serve canned data from data/weather-fixtures.json
 * (offline dev / deterministic demos).
 */
import fixtures from "@/data/weather-fixtures.json";
import {
  Condition,
  Season,
  TripDates,
  TripWeather,
  TripWeatherDay
} from "./trip-schema";

const GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";
const FORECAST_HORIZON_DAYS = 16;
const FETCH_TIMEOUT_MS = 4000;
const MAX_TRIP_DAYS = 30;

const DAILY_VARS =
  "temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum";

interface GeoResult {
  name: string;
  admin1?: string;
  country?: string;
  lat: number;
  lon: number;
}

async function getJSON(url: string): Promise<any | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function geocode(query: string): Promise<GeoResult | null> {
  const json = await getJSON(
    `${GEOCODE_URL}?name=${encodeURIComponent(query)}&count=1&language=en&format=json`
  );
  const hit = json?.results?.[0];
  if (!hit) return null;
  return {
    name: hit.name,
    admin1: hit.admin1,
    country: hit.country_code === "US" ? undefined : hit.country,
    lat: hit.latitude,
    lon: hit.longitude
  };
}

function toDays(daily: any): TripWeatherDay[] | null {
  const dates: string[] | undefined = daily?.time;
  if (!dates?.length) return null;
  return dates.map((date, i) => ({
    date,
    tMaxF: daily.temperature_2m_max?.[i] ?? NaN,
    tMinF: daily.temperature_2m_min?.[i] ?? NaN,
    precipChance: daily.precipitation_probability_max?.[i] ?? undefined,
    precipIn: daily.precipitation_sum?.[i] ?? undefined
  }));
}

async function fetchForecast(
  lat: number,
  lon: number,
  start: string,
  end: string
): Promise<TripWeatherDay[] | null> {
  const json = await getJSON(
    `${FORECAST_URL}?latitude=${lat}&longitude=${lon}&daily=${DAILY_VARS}` +
      `&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto` +
      `&start_date=${start}&end_date=${end}`
  );
  return toDays(json?.daily);
}

// Same calendar dates one year prior — good-enough normals for an MVP.
async function fetchClimate(
  lat: number,
  lon: number,
  start: string,
  end: string
): Promise<TripWeatherDay[] | null> {
  const shift = (iso: string) => {
    const d = new Date(iso + "T00:00:00Z");
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    return d.toISOString().slice(0, 10);
  };
  const json = await getJSON(
    `${ARCHIVE_URL}?latitude=${lat}&longitude=${lon}` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum` +
      `&temperature_unit=fahrenheit&precipitation_unit=inch&timezone=auto` +
      `&start_date=${shift(start)}&end_date=${shift(end)}`
  );
  const days = toDays(json?.daily);
  // Re-label with this year's dates so the sheet reads naturally.
  if (!days) return null;
  const startDate = new Date(start + "T00:00:00Z");
  return days.map((d, i) => {
    const date = new Date(startDate);
    date.setUTCDate(date.getUTCDate() + i);
    return { ...d, date: date.toISOString().slice(0, 10) };
  });
}

export function deriveConditions(days: TripWeatherDay[]): Condition[] {
  const out: Condition[] = [];
  const lows = days.map((d) => d.tMinF).filter((n) => !Number.isNaN(n));
  const highs = days.map((d) => d.tMaxF).filter((n) => !Number.isNaN(n));
  if (!lows.length || !highs.length) return out;
  const meanLow = lows.reduce((a, b) => a + b, 0) / lows.length;
  const meanHigh = highs.reduce((a, b) => a + b, 0) / highs.length;
  if (meanLow < 45) out.push("cold");
  if (meanHigh > 85) out.push("hot");
  if (wetDayCount(days) >= Math.ceil(days.length / 3)) out.push("wet");
  return out;
}

function wetDayCount(days: TripWeatherDay[]): number {
  return days.filter((d) =>
    d.precipChance !== undefined ? d.precipChance >= 50 : (d.precipIn ?? 0) >= 0.1
  ).length;
}

export function seasonFromDate(iso: string): Season {
  const month = new Date(iso + "T00:00:00Z").getUTCMonth() + 1;
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "fall";
  return "winter";
}

function placeLabel(loc: TripWeather["location"]): string {
  return [loc.name, loc.admin1, loc.country].filter(Boolean).join(", ");
}

function summaryText(
  kind: TripWeather["kind"],
  location: TripWeather["location"],
  days: TripWeatherDay[],
  highF: number,
  lowF: number,
  wetDays: number
): string {
  const lead =
    kind === "forecast"
      ? `Forecast for ${placeLabel(location)}`
      : `Typical conditions in ${placeLabel(location)} for these dates`;
  const wet =
    wetDays === 0
      ? "little rain expected"
      : `${wetDays} of ${days.length} days likely wet`;
  return `${lead}: highs near ${Math.round(highF)}°F, lows near ${Math.round(lowF)}°F, ${wet}.`;
}

function buildWeather(
  kind: TripWeather["kind"],
  location: TripWeather["location"],
  days: TripWeatherDay[]
): TripWeather {
  const highs = days.map((d) => d.tMaxF).filter((n) => !Number.isNaN(n));
  const lows = days.map((d) => d.tMinF).filter((n) => !Number.isNaN(n));
  const highF = highs.reduce((a, b) => a + b, 0) / Math.max(highs.length, 1);
  const lowF = lows.reduce((a, b) => a + b, 0) / Math.max(lows.length, 1);
  const wetDays = wetDayCount(days);
  return {
    kind,
    location,
    days,
    summary: {
      highF: Math.round(highF),
      lowF: Math.round(lowF),
      wetDays,
      derivedConditions: deriveConditions(days),
      derivedSeason: seasonFromDate(days[0]?.date ?? new Date().toISOString().slice(0, 10)),
      text: summaryText(kind, location, days, highF, lowF, wetDays)
    }
  };
}

function fixtureFor(destination: string): TripWeather | null {
  const q = destination.toLowerCase();
  const entry = (fixtures as { match: string[]; kind: string; location: any; days: TripWeatherDay[] }[]).find(
    (f) => f.match.some((m) => q.includes(m))
  );
  if (!entry) return null;
  return buildWeather(entry.kind as TripWeather["kind"], entry.location, entry.days);
}

export async function getTripWeather(
  destination: string,
  dates: TripDates
): Promise<TripWeather | null> {
  if (process.env.TC_WEATHER_FIXTURES === "1") {
    return fixtureFor(destination);
  }

  const start = dates.start;
  const end = dates.end && dates.end >= start ? dates.end : start;
  const startDate = new Date(start + "T00:00:00Z");
  if (Number.isNaN(startDate.getTime())) return null;

  // Cap absurd ranges so we never request months of daily data.
  const endDate = new Date(end + "T00:00:00Z");
  const cappedEnd =
    (endDate.getTime() - startDate.getTime()) / 86400000 > MAX_TRIP_DAYS
      ? new Date(startDate.getTime() + MAX_TRIP_DAYS * 86400000).toISOString().slice(0, 10)
      : end;

  const location = await geocode(destination);
  if (!location) return null;

  const daysOut = (startDate.getTime() - Date.now()) / 86400000;
  const useForecast = daysOut <= FORECAST_HORIZON_DAYS - 1 && daysOut >= -1;

  const days = useForecast
    ? await fetchForecast(location.lat, location.lon, start, cappedEnd)
    : await fetchClimate(location.lat, location.lon, start, cappedEnd);
  if (!days?.length) return null;

  return buildWeather(useForecast ? "forecast" : "climate", location, days);
}
