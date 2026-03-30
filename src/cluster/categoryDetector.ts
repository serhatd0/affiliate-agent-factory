/**
 * Category Detector: derive primary category from products.
 * Deterministic first - use product.category, aggregate most common.
 */

import type { NormalizedProduct } from "../source/types.js";
import type { CategoryDetectionResult } from "./types.js";

const TURKISH_CATEGORY_HINTS: Record<string, string> = {
  vantilatör: "vantilatör",
  fan: "vantilatör",
  klima: "klima",
  laptop: "laptop",
  kulaklık: "kulaklık",
  mouse: "mouse",
  klavye: "klavye",
  monitör: "monitör",
  tablet: "tablet",
  telefon: "telefon",
  televizyon: "televizyon",
  buzdolabı: "buzdolabı",
  çamaşır: "çamaşır makinesi",
  bulaşık: "bulaşık makinesi",
};

function extractCategoryFromName(name: string): string | null {
  const lower = name.toLowerCase();
  for (const [hint, category] of Object.entries(TURKISH_CATEGORY_HINTS)) {
    if (lower.includes(hint)) return category;
  }
  return null;
}

/**
 * Detect primary and secondary categories from products.
 */
export function detectCategory(products: NormalizedProduct[]): CategoryDetectionResult {
  const categoryCounts = new Map<string, number>();
  const secondary = new Set<string>();

  for (const p of products) {
    const cat = (p.category ?? "").trim();
    if (cat.length >= 2) {
      const count = (categoryCounts.get(cat) ?? 0) + 1;
      categoryCounts.set(cat, count);
    }

    const fromName = extractCategoryFromName(p.display_title ?? p.canonical_name ?? "");
    if (fromName) {
      secondary.add(fromName);
      const count = (categoryCounts.get(fromName) ?? 0) + 1;
      categoryCounts.set(fromName, count);
    }
  }

  if (categoryCounts.size === 0) {
    const firstName = products[0]?.display_title ?? products[0]?.canonical_name ?? "";
    const fallback = extractCategoryFromName(firstName) ?? "ürünler";
    return { primaryCategory: fallback, secondaryCategories: [] };
  }

  const sorted = [...categoryCounts.entries()].sort((a, b) => b[1] - a[1]);
  const primary = sorted[0][0];
  const secondaryList = sorted.slice(1, 5).map(([c]) => c).filter((c) => c !== primary);

  return {
    primaryCategory: primary,
    secondaryCategories: secondaryList,
  };
}
