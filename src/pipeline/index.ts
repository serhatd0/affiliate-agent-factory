/**
 * Product data pipeline - deterministic data layer.
 * AI must never scrape; AI only works from normalized structured product input.
 */

export {
  runProductDataPipeline,
  resolveKeywordSeedProducts,
  detectInputMode,
  ExtractionError,
} from "./productDataPipeline.js";
export type { InputMode, PipelineInput, PipelineResult } from "./types.js";
