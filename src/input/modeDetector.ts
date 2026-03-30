/**
 * Mode Detector: detect input mode from shape.
 * keyword | source_url | curated | affiliate_json
 * Deterministic - no AI.
 */

export type InputMode =
  | "keyword"
  | "source_url"
  | "curated"
  | "affiliate_json";

export interface ModeDetectorInput {
  keyword?: string;
  source_url?: string;
  affiliate_json?: unknown;
  affiliate_links?: Record<string, string>;
  curated_products?: unknown[];
  products?: unknown[];
}

/**
 * Detect input mode from available data shape.
 */
export function detectMode(input: ModeDetectorInput): InputMode {
  if (input.source_url?.trim()) {
    return "source_url";
  }

  if (
    input.affiliate_json &&
    typeof input.affiliate_json === "object" &&
    Array.isArray((input.affiliate_json as { products?: unknown[] }).products)
  ) {
    return "affiliate_json";
  }

  if (
    (input.curated_products && Array.isArray(input.curated_products) && input.curated_products.length > 0) ||
    (input.products && Array.isArray(input.products) && input.products.length > 0) ||
    (input.affiliate_links && Object.keys(input.affiliate_links).length > 0 && !input.keyword)
  ) {
    return "curated";
  }

  if (
    input.keyword?.trim() &&
    input.affiliate_links &&
    Object.keys(input.affiliate_links).length > 0
  ) {
    return "keyword";
  }

  return "keyword";
}
