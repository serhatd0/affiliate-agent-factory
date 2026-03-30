/**
 * Product data pipeline: deterministic data extraction before AI writing.
 * AI must never scrape; AI only works from normalized structured product input.
 *
 * Stages: resolver → scraper → extractor → normalizer → validator
 */

import { resolve } from "./resolver.js";
import { initialFetch, resolveLocale } from "../resolver/index.js";
import { extract } from "./extractor.js";
import { normalize } from "./normalizer.js";
import { validateProducts as validateProductsHardened } from "../validation/productValidator.js";
import { parseAffiliateJson } from "../normalization/affiliateJsonParser.js";
import { resolveProductNames } from "./productNameResolver.js";
import { validateCuratedInput, curatedInputToProducts } from "../source/curatedInput.js";
import { detectSource } from "../source/sourceDetector.js";
import { detectSourceLocale } from "../utils/sourceLocaleDetector.js";
import type { NormalizedProduct, SourceInfo } from "../source/types.js";
import type { InputMode, PipelineInput, PipelineResult } from "./types.js";
import { ExtractionError } from "./types.js";

export { ExtractionError } from "./types.js";

/**
 * Run full pipeline for source_url_mode: resolve → scrape → extract → normalize → validate.
 */
async function runSourceUrlPipeline(
  sourceUrl: string,
  forceLanguage?: string,
  forceLocale?: string
): Promise<PipelineResult> {
  const resolved = await resolve(sourceUrl);
  if (resolved.linkType === "unknown") {
    throw new ExtractionError(
      `Resolver: could not classify URL type for ${sourceUrl}`,
      "resolver",
      "unknown_link_type"
    );
  }

  const html = await initialFetch(resolved.final);
  const urlPath = (() => {
    try {
      const href = resolved.final.startsWith("http") ? resolved.final : `https://${resolved.final}`;
      return new URL(href).pathname;
    } catch {
      return undefined;
    }
  })();

  const sourceInfoWithLocale = resolveLocale({
    finalUrl: resolved.final,
    urlPath,
    html,
    force_language: forceLanguage,
    force_locale: forceLocale,
  });

  const { products: rawProducts } = await extract({
    html,
    url: resolved.final,
    linkType: resolved.linkType,
  });

  const normalized = normalize(rawProducts, sourceInfoWithLocale);
  const minProducts = resolved.linkType === "product" ? 1 : 10;
  const validation = validateProductsHardened(normalized, {
    minProducts,
    sourceInfo: sourceInfoWithLocale,
    linkType: resolved.linkType,
  });
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new ExtractionError(
      first?.message ?? "Product validation failed",
      "validator",
      first?.code
    );
  }

  return {
    products: validation.normalizedProducts,
    sourceInfo: sourceInfoWithLocale,
    mode: "source_url_mode",
  };
}

/**
 * Run pipeline for curated_product_list_mode: validate input → normalize → validate.
 */
function runCuratedPipeline(input: PipelineInput): PipelineResult {
  const curated = validateCuratedInput({
    keyword: input.keyword ?? "curated",
    language: input.force_language,
    locale: input.force_locale,
    affiliate_links: input.affiliate_links,
    products: input.curated_products,
  });
  const { products, sourceInfo } = curatedInputToProducts(curated);
  const minProducts = curated.generate_roundup_article ? 10 : 1;
  const validation = validateProductsHardened(products, {
    minProducts,
    sourceInfo,
    linkType: minProducts >= 10 ? "list" : "product",
  });
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new ExtractionError(
      first?.message ?? "Product validation failed",
      "validator",
      first?.code
    );
  }
  return {
    products: validation.normalizedProducts,
    sourceInfo,
    mode: "curated_product_list_mode",
  };
}

/**
 * Run pipeline for affiliate_json_mode: parse JSON with schema, normalize, validate.
 */
function runAffiliateJsonPipeline(
  affiliateJson: unknown,
  schema: { productsPath?: string; namePath?: string; urlPath?: string; [key: string]: unknown } | undefined,
  forceLanguage?: string,
  forceLocale?: string
): PipelineResult {
  const sourceInfo = {
    platform: "affiliate_json",
    domain: "affiliate_json",
    language: forceLanguage ?? "en",
    locale: forceLocale ?? "en-US",
    currency: "USD",
    market: "United States",
  };
  const products = parseAffiliateJson(affiliateJson, (schema ?? {}) as Parameters<typeof parseAffiliateJson>[1], sourceInfo);
  const validation = validateProductsHardened(products, {
    minProducts: 1,
    sourceInfo,
    linkType: "list",
  });
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new ExtractionError(
      first?.message ?? "Product validation failed",
      "validator",
      first?.code
    );
  }
  return {
    products: validation.normalizedProducts,
    sourceInfo,
    mode: "affiliate_json_mode",
  };
}

/**
 * Run pipeline for keyword_seed_mode: resolve product names from affiliate_links.
 * Call this AFTER AI has generated product names (e.g. from product_grounding).
 */
function runKeywordSeedPipeline(
  productNames: string[],
  affiliateLinks: Record<string, string>,
  keyword: string,
  forceLanguage?: string,
  forceLocale?: string
): PipelineResult {
  const sourceInfo = detectSource(
    Object.values(affiliateLinks)[0] ?? "https://example.com"
  );
  let sourceInfoWithLocale = sourceInfo;
  if (forceLanguage || forceLocale) {
    const localeConfig = detectSourceLocale({
      source_url: Object.values(affiliateLinks)[0],
      force_language: forceLanguage,
      force_locale: forceLocale,
    });
    sourceInfoWithLocale = {
      ...sourceInfo,
      language: localeConfig.language,
      locale: localeConfig.locale,
    };
  }

  const products = resolveProductNames(
    productNames,
    affiliateLinks,
    sourceInfoWithLocale
  );
  const validation = validateProductsHardened(products, {
    minProducts: 1,
    sourceInfo: sourceInfoWithLocale,
    linkType: "product",
  });
  if (!validation.valid) {
    const first = validation.errors[0];
    throw new ExtractionError(
      first?.message ?? "Product validation failed",
      "validator",
      first?.code
    );
  }

  return {
    products: validation.normalizedProducts,
    sourceInfo: sourceInfoWithLocale,
    mode: "keyword_seed_mode",
  };
}

/**
 * Run product data pipeline based on input mode.
 * Throws ExtractionError on failure - do not silently fallback.
 */
export async function runProductDataPipeline(
  input: PipelineInput
): Promise<PipelineResult> {
  switch (input.mode) {
    case "source_url_mode": {
      if (!input.source_url?.trim()) {
        throw new ExtractionError(
          "Pipeline: source_url is required in source_url_mode",
          "pipeline",
          "source_url_missing"
        );
      }
      return runSourceUrlPipeline(
        input.source_url,
        input.force_language,
        input.force_locale
      );
    }

    case "curated_product_list_mode": {
      if (
        (!input.affiliate_links || Object.keys(input.affiliate_links).length === 0) &&
        (!input.curated_products || input.curated_products.length === 0)
      ) {
        throw new ExtractionError(
          "Pipeline: affiliate_links or curated_products required in curated_product_list_mode",
          "pipeline",
          "curated_input_missing"
        );
      }
      return runCuratedPipeline(input);
    }

    case "keyword_seed_mode": {
      throw new ExtractionError(
        "Pipeline: keyword_seed_mode requires product names from AI first. Use resolveKeywordSeedProducts() after product_grounding.",
        "pipeline",
        "keyword_seed_use_resolve"
      );
    }

    case "affiliate_json_mode": {
      const json = input.affiliate_json ?? (input as { affiliate_json?: unknown }).affiliate_json;
      if (!json || typeof json !== "object") {
        throw new ExtractionError(
          "Pipeline: affiliate_json is required in affiliate_json_mode",
          "pipeline",
          "affiliate_json_missing"
        );
      }
      const schema = input.affiliateJson?.schema ?? (input as { affiliateJson?: { schema?: unknown } }).affiliateJson?.schema;
      return runAffiliateJsonPipeline(
        json,
        schema as Parameters<typeof runAffiliateJsonPipeline>[1],
        input.force_language,
        input.force_locale
      );
    }

    default: {
      throw new ExtractionError(
        `Pipeline: unknown mode ${(input as { mode?: string }).mode}`,
        "pipeline",
        "unknown_mode"
      );
    }
  }
}

/**
 * Resolve keyword_seed_mode: given AI-generated product names, resolve to NormalizedProduct[].
 * Call this after product_grounding outputs product names.
 */
export function resolveKeywordSeedProducts(
  productNames: string[],
  affiliateLinks: Record<string, string>,
  options?: { keyword?: string; force_language?: string; force_locale?: string }
): PipelineResult {
  return runKeywordSeedPipeline(
    productNames,
    affiliateLinks,
    options?.keyword ?? "keyword_seed",
    options?.force_language,
    options?.force_locale
  );
}

/**
 * Determine input mode from available data.
 */
export function detectInputMode(input: {
  source_url?: string;
  affiliate_links?: Record<string, string>;
  curated_products?: unknown[];
  affiliate_json?: unknown;
  keyword?: string;
}): InputMode {
  if (input.source_url?.trim()) {
    return "source_url_mode";
  }
  if (
    input.affiliate_json &&
    typeof input.affiliate_json === "object" &&
    Array.isArray((input.affiliate_json as { products?: unknown[] }).products)
  ) {
    return "affiliate_json_mode";
  }
  if (
    (input.curated_products && Array.isArray(input.curated_products) && input.curated_products.length > 0) ||
    (input.affiliate_links && Object.keys(input.affiliate_links).length > 0 && !input.keyword)
  ) {
    return "curated_product_list_mode";
  }
  if (input.keyword?.trim() && input.affiliate_links && Object.keys(input.affiliate_links).length > 0) {
    return "keyword_seed_mode";
  }
  return "keyword_seed_mode";
}
