/**
 * Multi-source adapter architecture - main entry point.
 *
 * Usage:
 * 1. resolveSourceUrl(url) - resolve short links, classify type
 * 2. detectSource(url) - get platform, market, locale
 * 3. parseSource(url) - full pipeline: resolve → detect → fetch → parse
 */

import { resolveSourceUrl } from "./sourceResolver.js";
import { detectSource } from "./sourceDetector.js";
import { getAdapterForUrl } from "./adapterRegistry.js";
import type { LinkType, NormalizedProduct, ParseResult, ResolvedUrl, SourceInfo, SourceMode } from "./types.js";

export type {
  ArticleJob,
  LinkType,
  ListModeOutput,
  NormalizedProduct,
  ParseResult,
  ResolvedUrl,
  SourceInfo,
  SourceMode,
} from "./types.js";
export { resolveSourceUrl } from "./sourceResolver.js";
export { detectSource } from "./sourceDetector.js";
export { getAdapterForUrl, registerAdapter } from "./adapterRegistry.js";
export { BaseAdapter } from "./adapters/baseAdapter.js";
export { validateCuratedInput, curatedInputToProducts } from "./curatedInput.js";
export type { CuratedInput, CuratedProduct } from "./curatedInput.js";

export class ListParseError extends Error {
  constructor(
    message: string,
    public readonly code: "list_parse_failed" | "product_urls_missing"
  ) {
    super(message);
    this.name = "ListParseError";
  }
}

async function fetchHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (compatible; AffiliateAgent/1.0)" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`SourceParser: fetch failed ${res.status} ${res.statusText} for ${url}`);
  }
  return res.text();
}

function linkTypeToMode(linkType: LinkType): SourceMode {
  if (linkType === "product") return "product";
  if (linkType === "list" || linkType === "category") return "list";
  return "product";
}

function validateListModeProducts(
  products: NormalizedProduct[],
  listSourceUrl: string
): void {
  const listUrl = listSourceUrl.replace(/\/$/, "");
  const seen = new Set<string>();

  for (const p of products) {
    const url = (p.source_url || p.affiliate_url || "").trim();
    if (!url) {
      throw new ListParseError(
        `Product "${p.canonical_name}" has no product URL - cannot use list URL for individual products`,
        "product_urls_missing"
      );
    }
    if (url === listSourceUrl || url === listUrl) {
      throw new ListParseError(
        `Product "${p.canonical_name}" reuses list URL - each product must have its own resolved product URL`,
        "product_urls_missing"
      );
    }
    if (seen.has(url)) {
      throw new ListParseError(
        `Duplicate product URL detected for "${p.canonical_name}"`,
        "product_urls_missing"
      );
    }
    seen.add(url);
  }
}

export interface ParseSourceOptions {
  resolveRedirects?: boolean;
}

/**
 * Full pipeline: resolve URL → detect source → fetch HTML → parse with adapter.
 * Fails clearly on resolution or parse errors (no silent fallback).
 */
export async function parseSource(url: string, options: ParseSourceOptions = {}): Promise<ParseResult> {
  const resolved = await resolveSourceUrl(url, { followRedirects: options.resolveRedirects ?? true });

  if (resolved.linkType === "unknown") {
    throw new Error(`SourceParser: could not classify link type for ${resolved.final}`);
  }

  const mode = linkTypeToMode(resolved.linkType);
  const sourceInfo = detectSource(resolved.final);
  const adapter = getAdapterForUrl(resolved.final);

  const html = await fetchHtml(resolved.final);

  const ctx = {
    sourceInfo,
    html,
    url: resolved.final,
  };

  let result: ParseResult;
  try {
    const raw = await adapter.parse(ctx, resolved.linkType);
    result = { ...raw, mode, listSourceUrl: mode === "list" ? resolved.final : undefined };
  } catch (err) {
    if (mode === "list") {
      throw new ListParseError(
        err instanceof Error ? err.message : String(err),
        "list_parse_failed"
      );
    }
    throw err;
  }

  if (mode === "list" && result.products.length > 0) {
    validateListModeProducts(result.products, resolved.final);
  }

  return result;
}

