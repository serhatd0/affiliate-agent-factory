/**
 * Normalizer stage: ensure all products conform to NormalizedProduct.
 * Deterministic - no AI.
 */

import type { NormalizedProduct, SourceInfo } from "../source/types.js";

export function normalize(
  products: Partial<NormalizedProduct>[],
  sourceInfo: SourceInfo
): NormalizedProduct[] {
  return products.map((p) => ({
    source_platform: p.source_platform ?? sourceInfo.platform,
    source_domain: p.source_domain ?? sourceInfo.domain,
    source_url: p.source_url ?? "",
    canonical_name: p.canonical_name ?? p.display_title ?? "Unknown",
    display_title: p.display_title ?? p.canonical_name ?? "Unknown",
    brand: p.brand ?? "",
    category: p.category ?? "",
    price: p.price ?? "",
    currency: p.currency ?? sourceInfo.currency,
    image: p.image ?? "",
    affiliate_url: p.affiliate_url ?? p.source_url ?? "",
    language: p.language ?? sourceInfo.language,
    locale: p.locale ?? sourceInfo.locale,
  }));
}
