/**
 * Build affiliate map: product names/IDs to affiliate URLs.
 * Used for affiliate JSON mode and keyword seed resolution.
 * Deterministic - no AI.
 */

import type { NormalizedProduct } from "../source/types.js";

export function buildAffiliateMap(products: NormalizedProduct[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const p of products) {
    const name = p.canonical_name ?? p.display_title;
    if (name?.trim() && p.affiliate_url?.trim()) {
      map[name.trim()] = p.affiliate_url.trim();
      if (p.display_title?.trim() && p.display_title !== name) {
        map[p.display_title.trim()] = p.affiliate_url.trim();
      }
    }
  }
  return map;
}
