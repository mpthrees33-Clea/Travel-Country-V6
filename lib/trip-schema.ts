import { z } from "zod";

export const Activity = z.enum(["hike-backpack", "climb", "paddle", "snow"]);
export type Activity = z.infer<typeof Activity>;

export const Season = z.enum(["spring", "summer", "fall", "winter"]);
export type Season = z.infer<typeof Season>;

export const Duration = z.enum(["day", "weekend", "3-5d", "week+"]);
export type Duration = z.infer<typeof Duration>;

export const Condition = z.enum([
  "cold",
  "wet",
  "hot",
  "altitude",
  "water"
]);
export type Condition = z.infer<typeof Condition>;

export const TripDates = z.object({
  start: z.string(), // ISO date, e.g. "2026-10-12"
  end: z.string().optional()
});
export type TripDates = z.infer<typeof TripDates>;

export const TripParams = z.object({
  activity: Activity,
  season: Season.optional(),
  duration: Duration.optional(),
  conditions: z.array(Condition).default([]),
  destination: z.string().optional(),
  dates: TripDates.optional(),
  freeform: z.string().optional()
});
export type TripParams = z.infer<typeof TripParams>;

export const GearSlotEnum = z.enum([
  "boots",
  "socks",
  "pack",
  "pants",
  "baselayer",
  "midlayer",
  "shell",
  "insulation",
  "parka",
  "headwear",
  "gloves",
  "sunglasses",
  "headlamp",
  "tent",
  "sleeping-bag",
  "sleeping-pad",
  "stove",
  "climbing-shoes",
  "harness",
  "helmet-climbing",
  "chalk-bag",
  "rope",
  "kayak",
  "paddle",
  "pfd",
  "snow-pants",
  "hydration",
  "cooking"
]);
export type GearSlot = z.infer<typeof GearSlotEnum>;

export const Fit = z.enum(["mens", "womens", "unisex"]);
export type Fit = z.infer<typeof Fit>;

export type SizeType = "top" | "bottom" | "footwear" | "one-size";

// Shopify-variant-shaped so a future inventory sync can drop in without rework.
export const ProductVariant = z.object({
  sku: z.string(),
  size: z.string(), // "M", "10.5", "32", "One Size"
  color: z.string().optional(),
  fit: Fit,
  inventoryQuantity: z.number().int().nonnegative()
});
export type ProductVariant = z.infer<typeof ProductVariant>;

export const ShopperProfile = z.object({
  fit: Fit.default("unisex"),
  sizes: z
    .object({
      top: z.string().optional(),
      bottom: z.string().optional(),
      footwear: z.string().optional()
    })
    .default({}),
  figure: z.enum(["a", "b"]).default("a")
});
export type ShopperProfile = z.infer<typeof ShopperProfile>;

export const ClosetItem = z.object({
  slot: GearSlotEnum,
  productId: z.string().optional(), // undefined = owns something unspecified for this slot
  addedAt: z.string()
});
export type ClosetItem = z.infer<typeof ClosetItem>;

export const Closet = z.object({ items: z.array(ClosetItem) });
export type Closet = z.infer<typeof Closet>;

export interface TripWeatherDay {
  date: string;
  tMaxF: number;
  tMinF: number;
  precipChance?: number; // forecast only
  precipIn?: number;
}

export interface TripWeather {
  kind: "forecast" | "climate"; // climate = typical conditions, not a forecast
  location: { name: string; admin1?: string; country?: string; lat: number; lon: number };
  days: TripWeatherDay[];
  summary: {
    highF: number;
    lowF: number;
    wetDays: number;
    derivedConditions: Condition[];
    derivedSeason: Season;
    text: string;
  };
}

export interface Loadout {
  query: TripParams;
  weather?: TripWeather;
  note?: string;
  slots: {
    slot: GearSlot;
    label: string;
    primary: Product | null;
    alternatives: Product[];
  }[];
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  price: number;
  category: string;
  slot: GearSlot;
  variant: string;
  tags: string[];
  image: string;
  description: string;
  url?: string; // live product page on travelcountry.com
  sizeType: SizeType;
  variants: ProductVariant[];
}

// Slots worn on the body; everything else renders under "Pack it" on the gear sheet.
export const WEAR_SLOTS: ReadonlySet<GearSlot> = new Set<GearSlot>([
  "boots",
  "socks",
  "pants",
  "baselayer",
  "midlayer",
  "shell",
  "insulation",
  "parka",
  "headwear",
  "gloves",
  "sunglasses",
  "snow-pants",
  "climbing-shoes",
  "harness",
  "pfd"
]);

export const SLOT_LABELS: Record<GearSlot, string> = {
  boots: "Footwear",
  socks: "Socks",
  pack: "Pack",
  pants: "Pants",
  baselayer: "Base layer",
  midlayer: "Mid layer",
  shell: "Shell jacket",
  insulation: "Insulation",
  parka: "Parka",
  headwear: "Headwear",
  gloves: "Gloves",
  sunglasses: "Sunglasses",
  headlamp: "Headlamp",
  tent: "Shelter",
  "sleeping-bag": "Sleeping bag",
  "sleeping-pad": "Sleeping pad",
  stove: "Stove",
  "climbing-shoes": "Climbing shoes",
  harness: "Harness",
  "helmet-climbing": "Helmet",
  "chalk-bag": "Chalk bag",
  rope: "Rope",
  kayak: "Kayak",
  paddle: "Paddle",
  pfd: "PFD",
  "snow-pants": "Snow pants",
  hydration: "Hydration",
  cooking: "Cooking"
};
