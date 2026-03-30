/**
 * Resolve AI-generated product names to URLs from affiliate_links.
 * Used in keyword_seed_mode - deterministic, no AI.
 */

import type { NormalizedProduct } from "../source/types.js";
import type { SourceInfo } from "../source/types.js";
import { ExtractionError } from "./types.js";

function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Find best matching URL for a product name from affiliate_links.
 * Tries exact match, then case-insensitive, then key-contains-name.
 * Uses "default" key as fallback when no product-specific match exists (unless strictMode).
 */
function resolveNameToUrl(
  name: string,
  affiliateLinks: Record<string, string>,
  strictMode?: boolean
): string | null {
  const n = normalizeForMatch(name);
  const entries = Object.entries(affiliateLinks).filter(([k]) => normalizeForMatch(k) !== "default");

  for (const [key, url] of entries) {
    if (!url?.trim()) continue;
    const k = normalizeForMatch(key);
    if (k === n) return url;
  }

  for (const [key, url] of entries) {
    if (!url?.trim()) continue;
    const k = normalizeForMatch(key);
    if (k.includes(n) || n.includes(k)) return url;
  }

  if (strictMode) return null;

  const defaultUrl = affiliateLinks["default"]?.trim();
  if (defaultUrl) return defaultUrl;

  return null;
}

/** Get product names that have explicit keys in affiliate_links (excluding "default"). Use for strict mode. */
export function getProductNamesFromAffiliateLinks(affiliateLinks: Record<string, string>): string[] {
  return Object.keys(affiliateLinks).filter((k) => normalizeForMatch(k) !== "default");
}

export interface ResolveProductNamesOptions {
  /** Require all names to resolve; if false, use only resolved (min 1) */
  requireAll?: boolean;
  /** If true, do NOT use "default" for unmatched names - only products with explicit keys. Prevents invented products. */
  strictMode?: boolean;
}

/**
 * Resolve product names (from AI) to NormalizedProduct[] using affiliate_links.
 * When requireAll is false (default), uses only resolved products; "default" key is fallback for unmatched names.
 */
export function resolveProductNames(
  productNames: string[],
  affiliateLinks: Record<string, string>,
  sourceInfo: SourceInfo,
  options?: ResolveProductNamesOptions
): NormalizedProduct[] {
  const effectiveLinks = Object.fromEntries(
    Object.entries(affiliateLinks).filter(([, url]) => url?.trim())
  );
  if (Object.keys(effectiveLinks).length === 0) {
    throw new ExtractionError(
      "ProductNameResolver: affiliate_links is required in keyword_seed_mode",
      "resolver",
      "affiliate_links_missing"
    );
  }

  const products: NormalizedProduct[] = [];
  const unresolved: string[] = [];

  const strictMode = options?.strictMode ?? true;

  for (const name of productNames) {
    const url = resolveNameToUrl(name.trim(), affiliateLinks, strictMode);
    if (!url) {
      unresolved.push(name);
      continue;
    }
    products.push({
      source_platform: sourceInfo.platform,
      source_domain: sourceInfo.domain,
      source_url: url,
      canonical_name: name.trim(),
      display_title: name.trim(),
      brand: "",
      category: "",
      price: "",
      currency: sourceInfo.currency,
      image: "",
      affiliate_url: url,
      language: sourceInfo.language,
      locale: sourceInfo.locale,
    });
  }

  if (products.length === 0) {
    throw new ExtractionError(
      `ProductNameResolver: could not resolve any product URLs. Unresolved: ${unresolved.join(", ")}. Add matching keys to affiliate_links or a "default" URL.`,
      "resolver",
      "unresolved_product_names"
    );
  }

  if (options?.requireAll && unresolved.length > 0) {
    throw new ExtractionError(
      `ProductNameResolver: could not resolve URLs for: ${unresolved.join(", ")}. Add these to affiliate_links.`,
      "resolver",
      "unresolved_product_names"
    );
  }

  if (unresolved.length > 0) {
    console.log(`[ProductNameResolver] Using ${products.length} resolved products; ${unresolved.length} unmatched (used default or filtered out)`);
  }

  return products;
}
