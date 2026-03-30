/**
 * Product Validator: hardened validation before content generation.
 * Stop on validation failure - publishing must not proceed.
 * Deterministic - no AI.
 */

import type { NormalizedProduct, SourceInfo } from "../source/types.js";

export interface ValidationError {
  code: string;
  message: string;
  productIndex?: number;
  productName?: string;
}

export interface ValidationWarning {
  code: string;
  message: string;
  productIndex?: number;
  productName?: string;
}

export interface ProductValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  normalizedProducts: NormalizedProduct[];
}

const REQUIRED_FIELDS = [
  "canonical_name",
  "display_title",
  "source_url",
  "affiliate_url",
] as const;

const GENERIC_NAMES = new Set([
  "product", "item", "unknown", "generic", "default",
  "ürün", "ürünler", "seçenek", "model", "bilinmiyor",
]);

function normalizeForDedup(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim();
}

export function validateProducts(
  products: NormalizedProduct[],
  options: {
    minProducts?: number;
    sourceInfo?: SourceInfo;
    linkType?: "product" | "list" | "category";
  } = {}
): ProductValidationResult {
  const { minProducts = 10, sourceInfo, linkType = "list" } = options;
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  const minRequired = linkType === "product" ? 1 : minProducts;

  if (products.length < minRequired) {
    errors.push({
      code: "product_count_insufficient",
      message: `Need at least ${minRequired} products, got ${products.length}`,
    });
  }

  const affiliateUrlCount = new Map<string, number>();
  for (let i = 0; i < products.length; i++) {
    const p = products[i];

    for (const field of REQUIRED_FIELDS) {
      const val = (p as unknown as Record<string, unknown>)[field];
      if (val === undefined || val === null || String(val).trim() === "") {
        errors.push({
          code: "required_field_missing",
          message: `Product missing required field: ${field}`,
          productIndex: i,
          productName: p.canonical_name ?? "?",
        });
      }
    }

    if (p.affiliate_url?.trim()) {
      const count = (affiliateUrlCount.get(p.affiliate_url) ?? 0) + 1;
      affiliateUrlCount.set(p.affiliate_url, count);
    }

    if (!p.category?.trim()) {
      warnings.push({
        code: "category_empty",
        message: "Product has empty category",
        productIndex: i,
        productName: p.canonical_name ?? "?",
      });
    }

    const name = (p.canonical_name ?? p.display_title ?? "").trim();
    if (GENERIC_NAMES.has(name.toLowerCase())) {
      errors.push({
        code: "product_name_too_generic",
        message: `Product name "${name}" is too generic`,
        productIndex: i,
        productName: name,
      });
    }

    const model = (p as { model?: string }).model ?? "";
    if (model && name.toLowerCase() === model.toLowerCase()) {
      warnings.push({
        code: "product_name_equals_model",
        message: "Product name equals model - consider more descriptive name",
        productIndex: i,
        productName: name,
      });
    }

    if (sourceInfo && p.language && p.language !== sourceInfo.language) {
      warnings.push({
        code: "locale_product_language_conflict",
        message: `Product language "${p.language}" differs from source locale "${sourceInfo.language}"`,
        productIndex: i,
        productName: p.canonical_name ?? "?",
      });
    }

    if (sourceInfo && p.currency && sourceInfo.currency && p.currency !== sourceInfo.currency) {
      warnings.push({
        code: "price_currency_conflict",
        message: `Product currency "${p.currency}" differs from source "${sourceInfo.currency}"`,
        productIndex: i,
        productName: p.canonical_name ?? "?",
      });
    }
  }

  const seenNames = new Map<string, number[]>();
  const seenNormalized = new Map<string, number[]>();
  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const name = (p.canonical_name ?? p.display_title ?? "").trim();
    if (name) {
      const arr = seenNames.get(name) ?? [];
      arr.push(i);
      seenNames.set(name, arr);
    }
    const norm = normalizeForDedup(name);
    if (norm.length >= 3) {
      const arr = seenNormalized.get(norm) ?? [];
      arr.push(i);
      seenNormalized.set(norm, arr);
    }
  }

  for (const [name, indices] of seenNames) {
    if (indices.length > 1) {
      errors.push({
        code: "duplicate_product_name",
        message: `Duplicate product name: "${name}" at indices ${indices.join(", ")}`,
        productName: name,
      });
    }
  }

  for (const [norm, indices] of seenNormalized) {
    const names = indices.map((i) => products[i].canonical_name ?? products[i].display_title);
    const uniqueNames = [...new Set(names)];
    if (uniqueNames.length > 1 && indices.length > 1) {
      errors.push({
        code: "normalized_duplicate",
        message: `Normalized duplicate products: ${uniqueNames.join(", ")}`,
      });
    }
  }

  for (const [url, count] of affiliateUrlCount) {
    if (count > products.length * 0.5) {
      warnings.push({
        code: "many_same_affiliate_url",
        message: `${count} products share the same affiliate URL - verify product diversity`,
      });
    }
  }

  if (products.length >= 5) {
    const withBrand = products.filter((p) => (p.brand ?? "").trim().length > 0).length;
    const withModel = products.filter((p) => ((p as { model?: string }).model ?? "").trim().length > 0).length;
    if (withBrand < products.length * 0.5) {
      warnings.push({
        code: "brand_parsing_low",
        message: `Only ${withBrand}/${products.length} products have brand - brand/model parsing may have failed`,
      });
    }
  }

  const valid = errors.length === 0;
  return {
    valid,
    errors,
    warnings,
    normalizedProducts: products,
  };
}
