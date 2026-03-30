/**
 * Extractor stage: parse HTML/JSON to extract raw product data.
 * Uses platform adapters - deterministic, no AI.
 */

import { detectSource } from "../source/sourceDetector.js";
import { getAdapterForUrl } from "../source/adapterRegistry.js";
import type { LinkType, NormalizedProduct, SourceInfo } from "../source/types.js";
import { ExtractionError } from "./types.js";

export interface ExtractInput {
  html: string;
  url: string;
  linkType: LinkType;
}

export async function extract(input: ExtractInput): Promise<{ products: NormalizedProduct[]; sourceInfo: SourceInfo }> {
  const sourceInfo = detectSource(input.url);
  const adapter = getAdapterForUrl(input.url);

  const ctx = {
    sourceInfo,
    html: input.html,
    url: input.url,
  };

  let products: NormalizedProduct[];

  try {
    if (input.linkType === "product") {
      products = [await adapter.parseProduct(ctx)];
    } else if (input.linkType === "list" || input.linkType === "category") {
      products = await adapter.parseList(ctx);
    } else {
      throw new ExtractionError(`Unknown link type: ${input.linkType}`, "extractor", "unknown_link_type");
    }
  } catch (err) {
    if (err instanceof ExtractionError) throw err;
    throw new ExtractionError(
      err instanceof Error ? err.message : String(err),
      "extractor",
      "extraction_failed"
    );
  }

  if (!Array.isArray(products)) {
    products = [];
  }

  return { products, sourceInfo };
}
