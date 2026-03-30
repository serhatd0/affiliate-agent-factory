/**
 * Input Router: single entry, routes to mode-specific handlers.
 * Deterministic - no AI.
 */

import { detectMode, type InputMode } from "./modeDetector.js";

export interface RouterInput {
  keyword?: string;
  source_url?: string;
  affiliate_json?: unknown;
  affiliate_links?: Record<string, string>;
  curated_products?: unknown[];
  products?: unknown[];
  force_language?: string;
  force_locale?: string;
}

export interface RouterResult {
  mode: InputMode;
  /** Resolved pipeline mode for existing pipeline */
  pipelineMode: "source_url_mode" | "curated_product_list_mode" | "keyword_seed_mode" | "affiliate_json_mode";
}

/**
 * Route input to appropriate handler mode.
 */
export function routeInput(input: RouterInput): RouterResult {
  const mode = detectMode(input);

  const pipelineModeMap: Record<InputMode, RouterResult["pipelineMode"]> = {
    keyword: "keyword_seed_mode",
    source_url: "source_url_mode",
    curated: "curated_product_list_mode",
    affiliate_json: "affiliate_json_mode",
  };

  return {
    mode,
    pipelineMode: pipelineModeMap[mode],
  };
}
