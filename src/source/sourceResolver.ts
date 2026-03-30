/**
 * Source resolver: resolve short links, detect final URL, classify link type.
 */

import type { LinkType, ResolvedUrl } from "./types.js";

const MAX_REDIRECTS = 5;

/** Short link domains that need resolution. */
const SHORT_LINK_PATTERNS = [
  /^amzn\.to$/i,
  /^bit\.ly$/i,
  /^t\.co$/i,
  /^go\.linksynergy\.com$/i,
  /^app\.hb\.biz$/i,
];

async function followRedirects(url: string): Promise<string> {
  let current = url;
  let redirectCount = 0;

  while (redirectCount < MAX_REDIRECTS) {
    const res = await fetch(current, {
      method: "GET",
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (compatible; AffiliateAgent/1.0)" },
      signal: AbortSignal.timeout(15000),
    });

    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      current = location.startsWith("http") ? location : new URL(location, current).href;
      redirectCount++;
      continue;
    }
    break;
  }

  return current;
}

/** URL path patterns for link type classification. */
const PRODUCT_PATTERNS: Array<{ platform: string; pattern: RegExp }> = [
  { platform: "amazon", pattern: /\/dp\/([A-Z0-9]{10})/i },
  { platform: "amazon", pattern: /\/gp\/product\/([A-Z0-9]{10})/i },
  { platform: "amazon", pattern: /\/gp\/aw\/d\/([A-Z0-9]{10})/i },
  { platform: "hepsiburada", pattern: /\/p-([a-z0-9]+)/i },
  { platform: "hepsiburada", pattern: /\/[^/]+-p-([a-z0-9]+)/i },
  { platform: "trendyol", pattern: /\/[^/]+-p-([a-z0-9]+)/i },
  { platform: "trendyol", pattern: /\/[^/]+-d-([a-z0-9]+)/i },
  { platform: "n11", pattern: /\/[^/]+-p-([a-z0-9]+)/i },
];

const LIST_PATTERNS: Array<{ platform: string; pattern: RegExp }> = [
  { platform: "amazon", pattern: /\/gp\/aw\/wishlist/i },
  { platform: "amazon", pattern: /\/hz\/wishlist/i },
  { platform: "amazon", pattern: /\/s\?k=/i },
  { platform: "hepsiburada", pattern: /\/[^/]+\/c-[a-z0-9]+/i },
  { platform: "hepsiburada", pattern: /\/liste(?:\/|$)/i },
  { platform: "hepsiburada", pattern: /\/listelerim(?:\/|$)/i },
  { platform: "hepsiburada", pattern: /\/list(?:\/|$)/i },
  { platform: "hepsiburada", pattern: /\/l\/[a-zA-Z0-9_-]+/i },
  { platform: "trendyol", pattern: /\/[^/]+\/c-[a-z0-9]+/i },
  { platform: "n11", pattern: /\/[^/]+\/c-[a-z0-9]+/i },
];

const CATEGORY_PATTERNS: RegExp[] = [
  /\/c-[a-z0-9]+/i,
  /\/s\?k=/i,
  /\/browse/i,
  /\/kategori/i,
  /\/category/i,
];

function extractHostname(url: string): string | null {
  try {
    const href = url.startsWith("http") ? url : `https://${url}`;
    return new URL(href).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function classifyLinkType(url: string): LinkType {
  const parsed = new URL(url.startsWith("http") ? url : `https://${url}`);
  const path = parsed.pathname + parsed.search;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  for (const { pattern } of PRODUCT_PATTERNS) {
    if (pattern.test(path)) return "product";
  }
  for (const { pattern } of LIST_PATTERNS) {
    if (pattern.test(path)) return "list";
  }
  for (const p of CATEGORY_PATTERNS) {
    if (p.test(path)) return "category";
  }

  if (host === "app.hb.biz" && /^\/[a-zA-Z0-9_-]+$/.test(parsed.pathname)) {
    return "list";
  }

  return "unknown";
}

function needsResolution(url: string): boolean {
  try {
    const host = extractHostname(url);
    if (!host) return false;
    for (const p of SHORT_LINK_PATTERNS) {
      if (p.test(host)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface ResolveOptions {
  followRedirects?: boolean;
}

/**
 * Resolve short links, detect final URL, classify link type.
 */
export async function resolveSourceUrl(
  url: string,
  options: ResolveOptions = {}
): Promise<ResolvedUrl> {
  const { followRedirects: doFollow = true } = options;
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error("SourceResolver: empty URL");
  }

  let final = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
  let resolved = false;

  if (doFollow && (needsResolution(final) || final.includes("redirect") || /app\.hb\.biz/i.test(final))) {
    try {
      final = await followRedirects(final);
      resolved = true;
    } catch (err) {
      throw new Error(`SourceResolver: failed to resolve redirects: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const linkType = classifyLinkType(final);

  return {
    original: trimmed,
    final,
    linkType,
    resolved,
  };
}
