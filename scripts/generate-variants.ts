/**
 * Mock inventory generator for data/products.json.
 *
 * Adds `sizeType` and a Shopify-shaped `variants` array to every product so
 * the trip planner can rank and badge by size/fit/stock. Inventory quantities
 * are derived from a hash of the SKU, so re-running the script is a no-op —
 * the same SKUs always get the same stock levels. This script is the seam a
 * real inventory sync (Shopify/POS) would replace.
 *
 * Usage: npm run variants  (or npx tsx scripts/generate-variants.ts)
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

type Fit = "mens" | "womens" | "unisex";
type SizeType = "top" | "bottom" | "footwear" | "one-size";

interface Variant {
  sku: string;
  size: string;
  fit: Fit;
  inventoryQuantity: number;
}

const SIZE_TYPE_BY_SLOT: Record<string, SizeType> = {
  pants: "bottom",
  "snow-pants": "bottom",
  baselayer: "top",
  midlayer: "top",
  shell: "top",
  insulation: "top",
  parka: "top",
  boots: "footwear",
  "climbing-shoes": "footwear"
};

const TOP_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const BOTTOM_SIZES = ["28", "30", "32", "34", "36", "38", "40"];
const FOOTWEAR_MENS = ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13"];
const FOOTWEAR_WOMENS = ["5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "11"];

// FNV-1a — deterministic stock per SKU so out-of-stock states are reproducible.
function hash(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

// 0–8 units, with roughly 20% of SKUs at 0.
function quantityFor(sku: string): number {
  const h = hash(sku);
  if (h % 5 === 0) return 0;
  return (h % 8) + 1;
}

function fitsFor(name: string, sizeType: SizeType): Fit[] {
  if (sizeType === "one-size") return ["unisex"];
  if (/women'?s/i.test(name)) return ["womens"];
  if (/(?<!wo)men'?s/i.test(name)) return ["mens"];
  return ["mens", "womens"];
}

function sizesFor(sizeType: SizeType, fit: Fit): string[] {
  switch (sizeType) {
    case "top":
      return TOP_SIZES;
    case "bottom":
      return BOTTOM_SIZES;
    case "footwear":
      return fit === "womens" ? FOOTWEAR_WOMENS : FOOTWEAR_MENS;
    case "one-size":
      return ["One Size"];
  }
}

function variantsFor(product: { id: string; name: string }, sizeType: SizeType): Variant[] {
  const out: Variant[] = [];
  for (const fit of fitsFor(product.name, sizeType)) {
    for (const size of sizesFor(sizeType, fit)) {
      const sku = `${product.id}-${fit}-${size.toLowerCase().replace(/\s+/g, "-")}`;
      out.push({ sku, size, fit, inventoryQuantity: quantityFor(sku) });
    }
  }
  return out;
}

async function main() {
  const file = path.resolve("data/products.json");
  const products = JSON.parse(await readFile(file, "utf8"));

  for (const p of products) {
    const sizeType: SizeType = SIZE_TYPE_BY_SLOT[p.slot] ?? "one-size";
    p.sizeType = sizeType;
    p.variants = variantsFor(p, sizeType);
  }

  await writeFile(file, JSON.stringify(products, null, 2) + "\n");
  const total = products.reduce((n: number, p: any) => n + p.variants.length, 0);
  const oos = products.reduce(
    (n: number, p: any) => n + p.variants.filter((v: Variant) => v.inventoryQuantity === 0).length,
    0
  );
  console.log(`Wrote ${products.length} products, ${total} variants (${oos} out of stock).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
