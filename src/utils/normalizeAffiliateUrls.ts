/**
 * Normalize affiliate URLs: strip tracking params, convert Amazon /gp/aw/d/ to /dp/.
 */

const TRACKING_PARAMS = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
  "ref", "ref_id", "ref_", "affiliate", "aff_id", "affiliate_id",
  "tag", "ascsubtag", "asc_refurl", "linkCode", "psc", "smid",
  "pf_rd_", "pd_rd_", "keywords", "qid", "sr", "s",
  "camp", "creative", "vehicle", "gclid", "fbclid", "msclkid",
]);

const AMAZON_DOMAINS = /amazon\.(com|com\.tr|de|co\.uk|fr|it|es|ca|in|jp|com\.br)/i;

function normalizeAmazonUrl(parsed: URL): string {
  let path = parsed.pathname;
  path = path.replace(/\/gp\/aw\/d\//i, "/dp/");
  path = path.replace(/\/gp\/product\//i, "/dp/");
  parsed.pathname = path;
  parsed.search = "";
  return parsed.toString();
}

export function normalizeAffiliateUrl(url: string | undefined): string | undefined {
  if (!url || typeof url !== "string") return url;
  const trimmed = url.trim();
  if (!trimmed.startsWith("http")) return url;

  try {
    const parsed = new URL(trimmed);

    if (AMAZON_DOMAINS.test(parsed.hostname)) {
      return normalizeAmazonUrl(parsed);
    }

    const paramsToRemove: string[] = [];
    for (const [key] of parsed.searchParams) {
      const keyLower = key.toLowerCase();
      if (TRACKING_PARAMS.has(keyLower)) paramsToRemove.push(key);
      else if (keyLower.startsWith("utm_") || keyLower.startsWith("ref") || keyLower.startsWith("aff")) paramsToRemove.push(key);
    }
    for (const key of paramsToRemove) {
      parsed.searchParams.delete(key);
    }
    let result = parsed.toString();
    if (result.endsWith("?")) result = result.slice(0, -1);
    return result;
  } catch {
    return url;
  }
}

export function normalizeAffiliateUrlsInObject<T extends Record<string, unknown>>(obj: T): T {
  const result = { ...obj };
  for (const [key, value] of Object.entries(result)) {
    if (key === "affiliate_url" && typeof value === "string") {
      (result as Record<string, unknown>)[key] = normalizeAffiliateUrl(value);
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      (result as Record<string, unknown>)[key] = normalizeAffiliateUrlsInObject(value as Record<string, unknown>);
    } else if (Array.isArray(value)) {
      (result as Record<string, unknown>)[key] = value.map((item) =>
        item && typeof item === "object" && !Array.isArray(item)
          ? normalizeAffiliateUrlsInObject(item as Record<string, unknown>)
          : item
      );
    }
  }
  return result;
}
