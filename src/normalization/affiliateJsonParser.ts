/**
 * Affiliate JSON Parser: extract products from JSON using schema.
 * namePath and urlPath minimum required.
 * Deterministic - no AI.
 */

import type { NormalizedProduct, SourceInfo } from "../source/types.js";

export interface AffiliateJsonSchema {
  productsPath?: string;
  namePath?: string;
  urlPath?: string;
  imagePath?: string;
  brandPath?: string;
  modelPath?: string;
  pricePath?: string;
  currencyPath?: string;
  categoryPath?: string;
  descriptionPath?: string;
  availabilityPath?: string;
  sourceUrlPath?: string;
  idPath?: string;
}

function getByPath(obj: unknown, path: string): unknown {
  if (!path || path === "$") return obj;
  const parts = path.replace(/^\$\.?/, "").split(".");
  let current: unknown = obj;
  for (const p of parts) {
    if (current == null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[p];
  }
  return current;
}

function getString(obj: unknown, path: string): string {
  if (!path) return "";
  const val = getByPath(obj, path);
  return val != null ? String(val).trim() : "";
}

/**
 * Parse affiliate JSON to NormalizedProduct[].
 * namePath and urlPath are required.
 */
export function parseAffiliateJson(
  json: unknown,
  schema: AffiliateJsonSchema,
  sourceInfo: SourceInfo
): NormalizedProduct[] {
  const productsPath = schema.productsPath ?? "$.products";
  const namePath = schema.namePath ?? "name";
  const urlPath = schema.urlPath ?? "url";

  const productsArr = getByPath(json, productsPath);
  if (!Array.isArray(productsArr) || productsArr.length === 0) {
    return [];
  }

  const nameKey = namePath.replace(/^\$\.?/, "");
  const urlKey = urlPath.replace(/^\$\.?/, "");

  const products: NormalizedProduct[] = [];

  for (const item of productsArr) {
    const name = getString(item, nameKey);
    const url = getString(item, urlKey);
    if (!name || !url) continue;

    const brand = getString(item, (schema.brandPath ?? "").replace(/^\$\.?/, ""));
    const model = getString(item, (schema.modelPath ?? "").replace(/^\$\.?/, ""));
    const category = getString(item, (schema.categoryPath ?? "").replace(/^\$\.?/, ""));
    const price = getString(item, (schema.pricePath ?? "").replace(/^\$\.?/, ""));
    const currency = getString(item, (schema.currencyPath ?? "").replace(/^\$\.?/, "")) || sourceInfo.currency;
    const image = getString(item, (schema.imagePath ?? "").replace(/^\$\.?/, ""));
    const sourceUrl = getString(item, (schema.sourceUrlPath ?? "").replace(/^\$\.?/, "")) || url;

    const displayTitle = name;
    const canonicalName = brand && model ? `${brand} ${model}`.trim() : name;

    products.push({
      source_platform: sourceInfo.platform,
      source_domain: sourceInfo.domain,
      source_url: sourceUrl,
      canonical_name: canonicalName,
      display_title: displayTitle,
      brand,
      category,
      price,
      currency,
      image,
      affiliate_url: url,
      language: sourceInfo.language,
      locale: sourceInfo.locale,
    });
  }

  return products;
}
