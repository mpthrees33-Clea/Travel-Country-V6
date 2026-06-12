"use client";
import { useEffect, useState } from "react";
import { Chip, Group } from "@/snippets/Chip";
import { Fit, ShopperProfile } from "@/lib/trip-schema";

const FITS: { value: Fit; label: string }[] = [
  { value: "womens", label: "Women's" },
  { value: "mens", label: "Men's" },
  { value: "unisex", label: "No preference" }
];

const TOP_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const BOTTOM_SIZES = ["28", "30", "32", "34", "36", "38", "40"];
const FOOTWEAR_MENS = ["7", "7.5", "8", "8.5", "9", "9.5", "10", "10.5", "11", "11.5", "12", "13"];
const FOOTWEAR_WOMENS = ["5.5", "6", "6.5", "7", "7.5", "8", "8.5", "9", "9.5", "10", "11"];

function hasAnySize(profile: ShopperProfile): boolean {
  return Boolean(profile.sizes.top || profile.sizes.bottom || profile.sizes.footwear);
}

function summaryFor(profile: ShopperProfile): string {
  const fit = FITS.find((f) => f.value === profile.fit)?.label ?? "";
  const sizes = [profile.sizes.top, profile.sizes.bottom, profile.sizes.footwear]
    .filter(Boolean)
    .join(" / ");
  return sizes ? `${fit} · ${sizes}` : fit;
}

export function ProfilePanel({
  profile,
  setProfile,
  hydrated
}: {
  profile: ShopperProfile;
  setProfile: (next: ShopperProfile) => void;
  hydrated: boolean;
}) {
  const [open, setOpen] = useState(true);

  // Collapse to the one-line summary for returning shoppers with a saved profile.
  useEffect(() => {
    if (hydrated && hasAnySize(profile)) setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  function setSize(kind: "top" | "bottom" | "footwear", size: string) {
    setProfile({
      ...profile,
      sizes: { ...profile.sizes, [kind]: size || undefined }
    });
  }

  if (!open) {
    return (
      <div className="mt-8 border-t border-rule pt-6 flex flex-wrap items-baseline gap-3">
        <p className="eyebrow">Your fit &amp; sizes</p>
        <span className="text-sm text-ink-muted">{summaryFor(profile)}</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="text-[12px] underline underline-offset-4 text-ink-muted hover:text-rust"
        >
          Edit
        </button>
      </div>
    );
  }

  return (
    <div className="mt-8 border-t border-rule pt-6">
      <div className="flex items-baseline justify-between mb-4">
        <p className="eyebrow">Your fit &amp; sizes</p>
        <span className="text-[11px] text-ink-muted">Saved on this device — no account needed</span>
      </div>

      <Group label="Fit">
        {FITS.map((f) => (
          <Chip
            key={f.value}
            active={profile.fit === f.value}
            onClick={() => setProfile({ ...profile, fit: f.value })}
          >
            {f.label}
          </Chip>
        ))}
      </Group>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <SizeSelect label="Tops & jackets" value={profile.sizes.top ?? ""} options={TOP_SIZES} onChange={(s) => setSize("top", s)} />
        <SizeSelect label="Pants (waist)" value={profile.sizes.bottom ?? ""} options={BOTTOM_SIZES} onChange={(s) => setSize("bottom", s)} />
        <SizeSelect
          label="Footwear (US)"
          value={profile.sizes.footwear ?? ""}
          options={profile.fit === "womens" ? FOOTWEAR_WOMENS : FOOTWEAR_MENS}
          onChange={(s) => setSize("footwear", s)}
        />
      </div>

      <Group label="Avatar">
        <Chip active={profile.figure === "a"} onClick={() => setProfile({ ...profile, figure: "a" })}>
          Figure A
        </Chip>
        <Chip active={profile.figure === "b"} onClick={() => setProfile({ ...profile, figure: "b" })}>
          Figure B
        </Chip>
      </Group>

      {hasAnySize(profile) && (
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[12px] underline underline-offset-4 text-ink-muted hover:text-rust"
        >
          Done
        </button>
      )}
    </div>
  );
}

function SizeSelect({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="eyebrow block mb-2">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-bg border border-rule p-3 font-sans text-sm focus:outline-none focus:border-rust"
      >
        <option value="">Not set</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
