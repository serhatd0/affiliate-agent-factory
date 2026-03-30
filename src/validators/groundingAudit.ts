/**
 * Grounding audit: deterministic checks for unverified products and suspicious model names.
 * Uses normalized product name matching before publish blocking.
 */

export interface GroundedProduct {
  name: string;
  model?: string;
  verified?: boolean;
  source_urls?: string[];
}

export interface NormalizedMatch {
  article_product: string;
  grounded_product: string;
}

export interface GroundingAuditResult {
  unverified_products_used: string[];
  suspicious_model_names: string[];
  normalized_matches: NormalizedMatch[];
  unmatched_products: string[];
  partially_verified_products: string[];
  warnings: string[];
  passed: boolean;
}

/**
 * Normalizes product names for matching. Handles:
 * - Parentheses: "Dell XPS 13 (9315)" → "dell xps 13 9315"
 * - Extra spaces
 * - Hyphens (treat as spaces)
 * - SKU differences: collapse punctuation
 */
export function normalizeProductNameForMatch(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*\(([^)]*)\)\s*/g, " $1 ")
    .replace(/[-–—]/g, " ")
    .replace(/[_\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function namesMatchExact(a: string, b: string): boolean {
  const na = normalizeProductNameForMatch(a);
  const nb = normalizeProductNameForMatch(b);
  return na === nb;
}

function namesMatchFuzzy(articleName: string, groundedName: string): boolean {
  const an = normalizeProductNameForMatch(articleName);
  const gn = normalizeProductNameForMatch(groundedName);

  if (an === gn) return true;

  const anCore = an.replace(/\s*(m1|m2|m3|2020|2021|2022|2023|2024|2025|2026)\s*/gi, " ").replace(/\s+/g, " ").trim();
  const gnCore = gn.replace(/\s*(m1|m2|m3|2020|2021|2022|2023|2024|2025|2026)\s*/gi, " ").replace(/\s+/g, " ").trim();

  return (
    gn.includes(an) ||
    an.includes(gn) ||
    gnCore.includes(anCore) ||
    anCore.includes(gnCore) ||
    anCore === gnCore
  );
}

function findBestMatch(
  articleProduct: string,
  groundedProducts: GroundedProduct[]
): { match: GroundedProduct; wasNormalized: boolean } | null {
  const exact = groundedProducts.find((gp) => namesMatchExact(articleProduct, gp.name));
  if (exact) return { match: exact, wasNormalized: false };

  const fuzzy = groundedProducts.find((gp) => namesMatchFuzzy(articleProduct, gp.name));
  if (fuzzy) return { match: fuzzy, wasNormalized: true };

  return null;
}

export function auditGrounding(
  articleProducts: Array<{ name: string }>,
  groundedProducts: GroundedProduct[],
  currentYear: number
): GroundingAuditResult {
  const unverified_products_used: string[] = [];
  const suspicious_model_names: string[] = [];
  const normalized_matches: NormalizedMatch[] = [];
  const unmatched_products: string[] = [];
  const partially_verified_products: string[] = [];
  const warnings: string[] = [];

  for (const gp of groundedProducts) {
    if (gp.verified === true) {
      const hasSource = Array.isArray(gp.source_urls) && gp.source_urls.some((u) => typeof u === "string" && u.trim().length > 0);
      if (!hasSource) {
        partially_verified_products.push(gp.name);
        warnings.push(`Product "${gp.name}" is verified but has no source_urls; consider adding manufacturer/retailer URLs`);
      }
    }
  }

  for (const ap of articleProducts) {
    const result = findBestMatch(ap.name, groundedProducts);
    if (!result) {
      unmatched_products.push(ap.name);
      continue;
    }

    if (result.match.verified === false) {
      unverified_products_used.push(ap.name);
    } else if (result.wasNormalized) {
      normalized_matches.push({
        article_product: ap.name,
        grounded_product: result.match.name,
      });
      warnings.push(
        `Product name normalized: "${ap.name}" matched grounded "${result.match.name}"`
      );
    }
  }

  const allProductNames = [
    ...articleProducts.map((p) => p.name),
    ...groundedProducts.map((p) => p.name || p.model || "").filter(Boolean),
  ];
  for (const name of allProductNames) {
    const match = name.match(/\((\d{4})\)|(\d{4})\s*model|(\d{4})\s*edition/i);
    if (match) {
      const yearStr = match[1] || match[2] || match[3];
      const year = parseInt(yearStr, 10);
      if (year > currentYear) {
        suspicious_model_names.push(name);
      }
    }
  }

  const passed =
    unverified_products_used.length === 0 &&
    suspicious_model_names.length === 0 &&
    unmatched_products.length === 0;

  return {
    unverified_products_used,
    suspicious_model_names: [...new Set(suspicious_model_names)],
    normalized_matches,
    unmatched_products,
    partially_verified_products,
    warnings,
    passed,
  };
}
