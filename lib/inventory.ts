import { Fit, Product, ProductVariant, ShopperProfile } from "./trip-schema";

export type AvailabilityStatus =
  | "in-your-size" // in stock in the shopper's size and fit
  | "fit-available" // their fit run exists in stock, but no size on file (or size sold out)
  | "one-size" // one-size item, in stock
  | "limited" // something is in stock, but not in their fit
  | "out-of-stock";

export interface Availability {
  status: AvailabilityStatus;
  matchingVariant?: ProductVariant;
}

export function sizeForProduct(product: Product, profile: ShopperProfile): string | undefined {
  if (product.sizeType === "one-size") return undefined;
  return profile.sizes[product.sizeType];
}

function fitMatches(variant: ProductVariant, fit: Fit): boolean {
  return variant.fit === fit || variant.fit === "unisex" || fit === "unisex";
}

export function inStockVariants(product: Product, fit?: Fit): ProductVariant[] {
  return product.variants.filter(
    (v) => v.inventoryQuantity > 0 && (!fit || fitMatches(v, fit))
  );
}

export function availability(product: Product, profile?: ShopperProfile): Availability {
  const inStock = product.variants.filter((v) => v.inventoryQuantity > 0);
  if (inStock.length === 0) return { status: "out-of-stock" };

  if (product.sizeType === "one-size") {
    return { status: "one-size", matchingVariant: inStock[0] };
  }
  if (!profile) {
    return { status: "fit-available", matchingVariant: inStock[0] };
  }

  const inFit = inStock.filter((v) => fitMatches(v, profile.fit));
  if (inFit.length === 0) return { status: "limited", matchingVariant: inStock[0] };

  const size = sizeForProduct(product, profile);
  if (size) {
    const exact = inFit.find((v) => v.size === size);
    if (exact) return { status: "in-your-size", matchingVariant: exact };
  }
  return { status: "fit-available", matchingVariant: inFit[0] };
}
