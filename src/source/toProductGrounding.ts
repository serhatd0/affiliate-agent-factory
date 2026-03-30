/**
 * Map NormalizedProduct from adapters to product grounding format used by the workflow.
 */

import type { NormalizedProduct } from "./types.js";

export interface ProductGroundingItem {
  name: string;
  brand: string;
  model: string;
  category: string;
  price_range?: string;
  source_urls: string[];
  affiliate_url?: string;
  image?: string;
  verified: boolean;
  verified_at?: string;
  briefNote?: string;
}

export function toProductGrounding(
  products: NormalizedProduct[],
  verifiedAt: string
): ProductGroundingItem[] {
  return products.map((p) => ({
    name: p.canonical_name || p.display_title,
    brand: p.brand || p.canonical_name.split(" ")[0] || "Unknown",
    model: p.canonical_name || p.display_title,
    category: p.category || "General",
    price_range: p.price ? `${p.price} ${p.currency}` : undefined,
    source_urls: [p.source_url],
    affiliate_url: p.affiliate_url,
    image: p.image,
    verified: true,
    verified_at: verifiedAt,
    briefNote: `Extracted from ${p.source_platform}`,
  }));
}
