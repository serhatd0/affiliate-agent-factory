/**
 * Validator stage: ensure required fields and minimum product count.
 * Deterministic - no AI.
 */

import type { NormalizedProduct } from "../source/types.js";
import { ExtractionError } from "./types.js";

const REQUIRED_FIELDS = [
  "canonical_name",
  "display_title",
  "source_url",
  "affiliate_url",
] as const;

const DEFAULT_MIN_PRODUCTS = 10;

export function validateProducts(
  products: NormalizedProduct[],
  minProducts: number = DEFAULT_MIN_PRODUCTS
): void {
  if (products.length < minProducts) {
    throw new ExtractionError(
      `Validator: need at least ${minProducts} products, got ${products.length}`,
      "validator",
      "product_count_insufficient"
    );
  }

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    for (const field of REQUIRED_FIELDS) {
      const val = p[field];
      if (val === undefined || val === null || String(val).trim() === "") {
        throw new ExtractionError(
          `Validator: product[${i}] "${p.canonical_name ?? "?"}" missing required field: ${field}`,
          "validator",
          "required_field_missing"
        );
      }
    }
  }
}
