"use client";
import { useCallback, useEffect, useState } from "react";
import type { ZodType, ZodTypeDef } from "zod";
import {
  Closet,
  GearSlot,
  Product,
  ProductVariant,
  ShopperProfile
} from "./trip-schema";

const PROFILE_KEY = "tc.profile.v1";
const CLOSET_KEY = "tc.closet.v1";
const CART_KEY = "tc.cart.v1";

/**
 * SSR-safe persisted state. Renders with `fallback` first, hydrates from
 * localStorage in an effect (never during render), and resets to the
 * fallback if stored data fails schema validation.
 */
export function useLocalJSON<T>(key: string, schema: ZodType<T, ZodTypeDef, unknown>, fallback: T) {
  const [value, setValue] = useState<T>(fallback);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = schema.safeParse(JSON.parse(raw));
        if (parsed.success) setValue(parsed.data);
        else window.localStorage.removeItem(key);
      }
    } catch {
      // Corrupt JSON or storage unavailable — keep the fallback.
    }
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          // Storage full/unavailable — state still updates for this session.
        }
        return resolved;
      });
    },
    [key]
  );

  return { value, update, hydrated };
}

export function useShopperProfile() {
  const { value, update, hydrated } = useLocalJSON(
    PROFILE_KEY,
    ShopperProfile,
    ShopperProfile.parse({})
  );
  return { profile: value, setProfile: update, hydrated };
}

export function useCloset() {
  const { value, update, hydrated } = useLocalJSON(CLOSET_KEY, Closet, { items: [] });

  const has = useCallback(
    (slot: GearSlot) => value.items.some((i) => i.slot === slot),
    [value]
  );
  const productIdFor = useCallback(
    (slot: GearSlot) => value.items.find((i) => i.slot === slot)?.productId,
    [value]
  );
  const add = useCallback(
    (slot: GearSlot, productId?: string) =>
      update((prev) => ({
        items: [
          ...prev.items.filter((i) => i.slot !== slot),
          { slot, productId, addedAt: new Date().toISOString() }
        ]
      })),
    [update]
  );
  const remove = useCallback(
    (slot: GearSlot) =>
      update((prev) => ({ items: prev.items.filter((i) => i.slot !== slot) })),
    [update]
  );

  return { closet: value, has, productIdFor, add, remove, hydrated };
}

export interface CartItem {
  productId: string;
  sku: string;
  price: number;
  qty: number;
}

export function addLoadoutToCart(
  items: { product: Product; variant?: ProductVariant }[]
): CartItem[] {
  const cartItems: CartItem[] = items.map(({ product, variant }) => ({
    productId: product.id,
    sku: variant?.sku ?? product.variants[0]?.sku ?? product.id,
    price: product.price,
    qty: 1
  }));
  try {
    window.localStorage.setItem(
      CART_KEY,
      JSON.stringify({ items: cartItems, updatedAt: new Date().toISOString() })
    );
  } catch {
    // Storage unavailable — the UI confirmation still reflects the attempt.
  }
  return cartItems;
}
