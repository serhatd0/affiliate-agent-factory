/**
 * Curated product list input mode.
 * Direct JSON input - no marketplace parsing required.
 */

import type { NormalizedProduct } from "./types.js";

export interface CuratedProduct {
  name: string;
  affiliate_url?: string;
}

export interface CuratedInput {
  keyword: string;
  language?: string;
  locale?: string;
  currency?: string;
  market?: string;
  generate_individual_articles?: boolean;
  generate_roundup_article?: boolean;
  /** Product name -> affiliate URL mapping */
  affiliate_links?: Record<string, string>;
  /** Fallback URL when product has no specific link */
  default_affiliate_url?: string;
  /** Alternative: explicit products array */
  products?: CuratedProduct[];
}

const DEFAULT_LOCALE = {
  language: "en",
  locale: "en-US",
  currency: "USD",
  market: "United States",
};

/**
 * Validate and normalize curated input.
 */
export function validateCuratedInput(input: unknown): CuratedInput {
  if (!input || typeof input !== "object") {
    throw new Error("CuratedInput: input must be a non-empty object");
  }

  const obj = input as Record<string, unknown>;

  const keyword = obj.keyword;
  if (typeof keyword !== "string" || !keyword.trim()) {
    throw new Error("CuratedInput: keyword is required and must be a non-empty string");
  }

  const affiliateLinks = obj.affiliate_links;
  const products = obj.products;
  const defaultUrl = obj.default_affiliate_url;

  if (
    (!affiliateLinks || typeof affiliateLinks !== "object" || Object.keys(affiliateLinks).length === 0) &&
    (!products || !Array.isArray(products) || products.length === 0)
  ) {
    throw new Error("CuratedInput: either affiliate_links (with at least one entry) or products array is required");
  }

  const generateIndividual = obj.generate_individual_articles !== false;
  const generateRoundup = obj.generate_roundup_article === true;

  if (!generateIndividual && !generateRoundup) {
    throw new Error(
      "CuratedInput: at least one of generate_individual_articles or generate_roundup_article must be true"
    );
  }

  return {
    keyword: keyword.trim(),
    language: typeof obj.language === "string" ? obj.language.trim() : DEFAULT_LOCALE.language,
    locale: typeof obj.locale === "string" ? obj.locale.trim() : DEFAULT_LOCALE.locale,
    currency: typeof obj.currency === "string" ? obj.currency.trim() : DEFAULT_LOCALE.currency,
    market: typeof obj.market === "string" ? obj.market.trim() : DEFAULT_LOCALE.market,
    generate_individual_articles: generateIndividual,
    generate_roundup_article: generateRoundup,
    affiliate_links:
      affiliateLinks && typeof affiliateLinks === "object"
        ? (Object.fromEntries(
            Object.entries(affiliateLinks).filter(
              (e): e is [string, string] => typeof e[0] === "string" && typeof e[1] === "string"
            )
          ) as Record<string, string>)
        : undefined,
    default_affiliate_url: typeof defaultUrl === "string" ? defaultUrl.trim() : undefined,
    products: Array.isArray(products)
      ? products
          .filter((p): p is CuratedProduct => p && typeof p === "object" && typeof (p as CuratedProduct).name === "string")
          .map((p) => ({
            name: String((p as CuratedProduct).name).trim(),
            affiliate_url: typeof (p as CuratedProduct).affiliate_url === "string" ? (p as CuratedProduct).affiliate_url : undefined,
          }))
      : undefined,
  };
}

/**
 * Convert curated input to NormalizedProduct[] and locale config.
 */
export function curatedInputToProducts(input: CuratedInput): {
  products: NormalizedProduct[];
  sourceInfo: { platform: string; domain: string; language: string; locale: string; currency: string; market: string };
} {
  const sourceInfo = {
    platform: "curated",
    domain: "curated",
    language: input.language ?? DEFAULT_LOCALE.language,
    locale: input.locale ?? DEFAULT_LOCALE.locale,
    currency: input.currency ?? DEFAULT_LOCALE.currency,
    market: input.market ?? DEFAULT_LOCALE.market,
  };

  const products: NormalizedProduct[] = [];
  const linkMap = input.affiliate_links ?? {};
  const defaultUrl = input.default_affiliate_url ?? "";

  if (input.products && input.products.length > 0) {
    for (const p of input.products) {
      const url = p.affiliate_url ?? linkMap[p.name] ?? defaultUrl;
      if (!url) {
        throw new Error(`CuratedInput: product "${p.name}" has no affiliate_url and no default_affiliate_url`);
      }
      products.push({
        source_platform: "curated",
        source_domain: "curated",
        source_url: url,
        canonical_name: p.name,
        display_title: p.name,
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
  } else {
    for (const [name, url] of Object.entries(linkMap)) {
      const finalUrl = url || defaultUrl;
      if (!finalUrl) {
        throw new Error(`CuratedInput: product "${name}" has no URL and no default_affiliate_url`);
      }
      products.push({
        source_platform: "curated",
        source_domain: "curated",
        source_url: finalUrl,
        canonical_name: name,
        display_title: name,
        brand: "",
        category: "",
        price: "",
        currency: sourceInfo.currency,
        image: "",
        affiliate_url: finalUrl,
        language: sourceInfo.language,
        locale: sourceInfo.locale,
      });
    }
  }

  if (products.length === 0) {
    throw new Error("CuratedInput: no products could be derived from affiliate_links or products array");
  }

  return { products, sourceInfo };
}
