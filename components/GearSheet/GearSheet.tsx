"use client";
import { useState } from "react";
import { GearSheetItem } from "./GearSheetItem";
import { availability } from "@/lib/inventory";
import { addLoadoutToCart, useCloset } from "@/lib/local-store";
import {
  GearSlot,
  Loadout,
  Product,
  ProductVariant,
  ShopperProfile,
  WEAR_SLOTS
} from "@/lib/trip-schema";

function formatDateRange(start?: string, end?: string): string {
  if (!start) return "";
  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(iso + "T00:00:00").toLocaleDateString("en-US", opts);
  const full: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" };
  if (!end || end === start) return fmt(start, full);
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return sameMonth
    ? `${fmt(start, { month: "short", day: "numeric" })} – ${fmt(end, { day: "numeric", year: "numeric" })}`
    : `${fmt(start, { month: "short", day: "numeric" })} – ${fmt(end, full)}`;
}

export function GearSheet({
  loadout,
  profile,
  weatherStatus,
  onSwap,
  onEdit
}: {
  loadout: Loadout;
  profile: ShopperProfile;
  weatherStatus: string;
  onSwap: (slot: GearSlot, product: Product) => void;
  onEdit: () => void;
}) {
  const closet = useCloset();
  const [sizeBySlot, setSizeBySlot] = useState<Partial<Record<GearSlot, ProductVariant>>>({});
  const [cartAdded, setCartAdded] = useState<{ count: number; total: number } | null>(null);

  const owned = loadout.slots.filter((s) => closet.has(s.slot));
  const needed = loadout.slots.filter((s) => !closet.has(s.slot));
  const wearIt = needed.filter((s) => WEAR_SLOTS.has(s.slot));
  const packIt = needed.filter((s) => !WEAR_SLOTS.has(s.slot));

  const neededTotal = needed.reduce((sum, s) => sum + (s.primary?.price ?? 0), 0);
  const ownedTotal = owned.reduce((sum, s) => sum + (s.primary?.price ?? 0), 0);

  function toggleOwned(slot: GearSlot, productId?: string) {
    setCartAdded(null);
    if (closet.has(slot)) closet.remove(slot);
    else closet.add(slot, productId);
  }

  function variantFor(slot: GearSlot, product: Product): ProductVariant | undefined {
    return sizeBySlot[slot] ?? availability(product, profile).matchingVariant;
  }

  function addToCart() {
    const items = needed
      .filter((s) => s.primary)
      .map((s) => ({ product: s.primary!, variant: variantFor(s.slot, s.primary!) }));
    addLoadoutToCart(items);
    setCartAdded({ count: items.length, total: neededTotal });
  }

  const { query, weather, note } = loadout;
  const dateRange = formatDateRange(query.dates?.start, query.dates?.end);

  const renderItem = (s: Loadout["slots"][number], isOwned: boolean) => (
    <GearSheetItem
      key={s.slot}
      label={s.label}
      product={s.primary}
      profile={profile}
      alternatives={s.alternatives}
      owned={isOwned}
      selectedSku={sizeBySlot[s.slot]?.sku}
      onSizeChange={(v) => {
        setSizeBySlot((prev) => ({ ...prev, [s.slot]: v }));
        setCartAdded(null);
      }}
      onSwap={(p) => {
        setSizeBySlot((prev) => ({ ...prev, [s.slot]: undefined }));
        setCartAdded(null);
        onSwap(s.slot, p);
      }}
      onToggleOwned={() => toggleOwned(s.slot, s.primary?.id)}
    />
  );

  return (
    <div className="gear-sheet">
      {/* Trip header */}
      {(query.destination || dateRange || weather) && (
        <div className="bg-surface border border-rule p-6 mb-6">
          {query.destination && (
            <p className="font-serif text-xl leading-tight">
              {query.destination}
              {dateRange && <span className="text-ink-muted"> · {dateRange}</span>}
            </p>
          )}
          {!query.destination && dateRange && (
            <p className="font-serif text-xl leading-tight">{dateRange}</p>
          )}
          {weather && (
            <p className="text-sm text-ink-muted mt-2">
              <span className="eyebrow mr-2">{weather.kind === "forecast" ? "Forecast" : "Typical conditions"}</span>
              {weather.summary.text}
            </p>
          )}
          {weatherStatus === "unavailable" && query.destination && (
            <p className="text-[11px] text-ink-muted mt-2">
              Couldn&rsquo;t fetch weather for &ldquo;{query.destination}&rdquo; — using season defaults.
            </p>
          )}
          {note && note !== weather?.summary.text && (
            <p className="font-serif italic text-lg mt-3">&ldquo;{note}&rdquo;</p>
          )}
        </div>
      )}

      {/* Sections */}
      {wearIt.length > 0 && (
        <div className="bg-surface border border-rule p-6 mb-6">
          <p className="eyebrow mb-2">Wear it</p>
          {wearIt.map((s) => renderItem(s, false))}
        </div>
      )}
      {packIt.length > 0 && (
        <div className="bg-surface border border-rule p-6 mb-6">
          <p className="eyebrow mb-2">Pack it</p>
          {packIt.map((s) => renderItem(s, false))}
        </div>
      )}
      {owned.length > 0 && (
        <div className="bg-surface border border-rule p-6 mb-6">
          <p className="eyebrow mb-2">From your closet</p>
          {owned.map((s) => renderItem(s, true))}
        </div>
      )}

      {/* Totals + actions */}
      <div className="bg-surface border border-rule p-6 md:sticky md:bottom-4 print:static">
        <p className="font-serif text-xl">
          ${neededTotal.toLocaleString()} to buy
          {ownedTotal > 0 && (
            <span className="text-ink-muted text-base"> · ${ownedTotal.toLocaleString()} already owned</span>
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-3 print:hidden">
          <button onClick={onEdit} className="btn btn-ghost text-sm">
            ← Edit trip
          </button>
          <button onClick={() => window.print()} className="btn btn-ghost text-sm">
            Print checklist
          </button>
          <button onClick={addToCart} className="btn btn-primary text-sm" disabled={!!cartAdded || needed.length === 0}>
            {cartAdded
              ? `Added — ${cartAdded.count} items · $${cartAdded.total.toLocaleString()}`
              : "Add loadout to cart"}
          </button>
        </div>
      </div>
    </div>
  );
}
