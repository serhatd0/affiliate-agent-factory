/**
 * Normalizes product display names in article content.
 * Uses canonical names (brand + model) in article text; keeps full names only in affiliate link metadata.
 * Example: "HyperX Cloud III Kırmızı Siyah Kablolu Oyuncu Kulaklığı" -> "HyperX Cloud III"
 */

export interface GroundedProduct {
  name: string;
  brand?: string;
  model?: string;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Derives canonical display name: brand + model when both exist, else the shortest meaningful part of name.
 */
export function getCanonicalDisplayName(product: GroundedProduct): string {
  if (product.brand && product.model) {
    const combined = `${product.brand} ${product.model}`.trim();
    if (combined.length >= 3) return combined;
  }
  if (product.brand) return product.brand;
  if (product.model) return product.model;
  return product.name;
}

/**
 * Normalizes product names in HTML content. Replaces long/marketplace-specific names with canonical form.
 * Preserves affiliate links; only the visible text is normalized.
 */
export function normalizeProductNamesInContent(
  html: string,
  groundedProducts: GroundedProduct[]
): string {
  let result = html;

  for (const product of groundedProducts) {
    const fullName = product.name.trim();
    const canonical = getCanonicalDisplayName(product);
    if (fullName === canonical || fullName.length <= canonical.length + 2) continue;

    const regex = new RegExp(escapeRegex(fullName), "gi");
    result = result.replace(regex, canonical);
  }

  return result;
}
