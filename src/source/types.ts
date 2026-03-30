/**
 * Shared types for the multi-source adapter architecture.
 */

export type LinkType = "product" | "list" | "category" | "unknown";

/** Explicit pipeline mode: product = single product page, list = multi-product source. */
export type SourceMode = "product" | "list";

export interface ResolvedUrl {
  original: string;
  final: string;
  linkType: LinkType;
  resolved: boolean;
}

export interface SourceInfo {
  platform: string;
  domain: string;
  language: string;
  locale: string;
  currency: string;
  market: string;
}

/** Normalized product structure - all adapters must output this. */
export interface NormalizedProduct {
  source_platform: string;
  source_domain: string;
  source_url: string;
  canonical_name: string;
  display_title: string;
  brand: string;
  category: string;
  price: string;
  currency: string;
  image: string;
  affiliate_url: string;
  language: string;
  locale: string;
}

export interface ParseResult {
  products: NormalizedProduct[];
  linkType: LinkType;
  sourceInfo: SourceInfo;
  mode: SourceMode;
  listSourceUrl?: string;
}

/** Raw result from adapter (before mode enrichment). */
export interface AdapterParseResult {
  products: NormalizedProduct[];
  linkType: LinkType;
  sourceInfo: SourceInfo;
}

/** Article job for workflow execution. */
export interface ArticleJob {
  keyword: string;
  product?: NormalizedProduct;
  products?: NormalizedProduct[];
  affiliate_links: Record<string, string>;
  source_url: string;
  isRoundup: boolean;
}

/** List mode output structure. */
export interface ListModeOutput {
  products: NormalizedProduct[];
  individual_article_jobs: ArticleJob[];
  roundup_article_job?: ArticleJob;
}
