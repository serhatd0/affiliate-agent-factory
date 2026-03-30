/**
 * Product data pipeline types.
 * Data layer is deterministic; AI layer consumes normalized products only.
 */

import type { NormalizedProduct, SourceInfo } from "../source/types.js";

export type InputMode =
  | "keyword_seed_mode"
  | "source_url_mode"
  | "curated_product_list_mode"
  | "affiliate_json_mode";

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

export interface PipelineInput {
  mode: InputMode;
  keyword?: string;
  source_url?: string;
  affiliate_links?: Record<string, string>;
  curated_products?: Array<{ name: string; affiliate_url?: string }>;
  affiliate_json?: unknown;
  affiliateJson?: { schema?: AffiliateJsonSchema };
  force_language?: string;
  force_locale?: string;
}

export interface PipelineResult {
  products: NormalizedProduct[];
  sourceInfo: SourceInfo;
  mode: InputMode;
}

export class ExtractionError extends Error {
  constructor(
    message: string,
    public readonly stage: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = "ExtractionError";
  }
}
