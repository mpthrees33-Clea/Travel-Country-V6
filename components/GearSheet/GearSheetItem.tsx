"use client";
import Image from "next/image";
import { useState } from "react";
import { availability, inStockVariants, AvailabilityStatus } from "@/lib/inventory";
import { Product, ProductVariant, ShopperProfile } from "@/lib/trip-schema";

const BADGE: Record<AvailabilityStatus, { text: string; cls: string }> = {
  "in-your-size": { text: "In stock in your size", cls: "text-moss border-moss" },
  "one-size": { text: "In stock", cls: "text-ink-muted border-rule" },
  "fit-available": { text: "In stock", cls: "text-ink-muted border-rule" },
  limited: { text: "Limited sizes", cls: "text-rust border-rust" },
  "out-of-stock": { text: "Out of stock", cls: "text-rust border-rust" }
};

export function GearSheetItem({
  label,
  product,
  profile,
  alternatives,
  owned,
  selectedSku,
  onSizeChange,
  onSwap,
  onToggleOwned
}: {
  label: string;
  product: Product | null;
  profile: ShopperProfile;
  alternatives: Product[];
  owned: boolean;
  selectedSku?: string;
  onSizeChange: (variant: ProductVariant) => void;
  onSwap: (product: Product) => void;
  onToggleOwned: () => void;
}) {
  const [showAlts, setShowAlts] = useState(false);

  if (!product) {
    return (
      <div className="flex items-start gap-4 py-4 border-t border-rule">
        <div className="w-16 h-16 shrink-0 bg-surface-2" />
        <div className="flex-1">
          <p className="eyebrow">{label}</p>
          <p className="text-sm text-ink-muted italic">No match in catalog yet — ask staff.</p>
        </div>
      </div>
    );
  }

  const avail = availability(product, profile);
  const badge = BADGE[avail.status];
  const sizeOptions =
    product.sizeType === "one-size" ? [] : inStockVariants(product, profile.fit);
  const selected = selectedSku ?? avail.matchingVariant?.sku ?? "";

  return (
    <div className={`py-4 border-t border-rule ${owned ? "opacity-80" : ""}`}>
      <div className="flex items-start gap-4">
        <div className="w-16 h-16 relative shrink-0 bg-surface-2 overflow-hidden">
          <Image src={product.image} alt={product.name} fill className="object-cover" sizes="64px" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="eyebrow">{label}</p>
            {!owned && (
              <span className={`text-[10px] uppercase tracking-wider border px-2 py-0.5 print:hidden ${badge.cls}`}>
                {badge.text}
              </span>
            )}
          </div>
          <p className="font-serif text-lg leading-tight">{product.name}</p>
          <p className="text-sm text-ink-muted">
            {product.brand} · ${product.price}
            {owned && <span className="italic"> · from your closet</span>}
          </p>

          {!owned && (
            <div className="mt-2 flex flex-wrap items-center gap-3 print:hidden">
              {sizeOptions.length > 0 && (
                <select
                  value={selected}
                  onChange={(e) => {
                    const v = sizeOptions.find((o) => o.sku === e.target.value);
                    if (v) onSizeChange(v);
                  }}
                  className="bg-bg border border-rule px-2 py-1 text-[12px] focus:outline-none focus:border-rust"
                  aria-label={`Size for ${product.name}`}
                >
                  {!sizeOptions.some((o) => o.sku === selected) && (
                    <option value="">Pick a size</option>
                  )}
                  {sizeOptions.map((v) => (
                    <option key={v.sku} value={v.sku}>
                      {v.fit === "unisex" ? v.size : `${v.fit === "womens" ? "W" : "M"} ${v.size}`}
                    </option>
                  ))}
                </select>
              )}
              {alternatives.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAlts(!showAlts)}
                  className="text-[12px] underline underline-offset-4 text-ink-muted hover:text-rust"
                >
                  {showAlts ? "Hide options" : `Swap (${alternatives.length})`}
                </button>
              )}
              <button
                type="button"
                onClick={onToggleOwned}
                className="text-[12px] underline underline-offset-4 text-ink-muted hover:text-rust"
              >
                I have this
              </button>
            </div>
          )}
          {owned && (
            <button
              type="button"
              onClick={onToggleOwned}
              className="mt-1 text-[12px] underline underline-offset-4 text-ink-muted hover:text-rust print:hidden"
            >
              Actually, I need one
            </button>
          )}
        </div>
      </div>

      {showAlts && !owned && (
        <div className="mt-3 ml-20 space-y-2 print:hidden">
          {alternatives.map((alt) => {
            const altBadge = BADGE[availability(alt, profile).status];
            return (
              <button
                key={alt.id}
                type="button"
                onClick={() => {
                  onSwap(alt);
                  setShowAlts(false);
                }}
                className="flex items-center gap-3 w-full text-left p-2 border border-rule hover:border-ink transition-colors bg-bg"
              >
                <div className="w-10 h-10 relative shrink-0 bg-surface-2 overflow-hidden">
                  <Image src={alt.image} alt={alt.name} fill className="object-cover" sizes="40px" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm leading-tight truncate">{alt.name}</p>
                  <p className="text-[12px] text-ink-muted">
                    {alt.brand} · ${alt.price}
                  </p>
                </div>
                <span className={`text-[10px] uppercase tracking-wider border px-2 py-0.5 shrink-0 ${altBadge.cls}`}>
                  {altBadge.text}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
