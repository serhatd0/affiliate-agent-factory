/**
 * Base adapter interface for product/list parsing.
 * All platform-specific adapters must implement this.
 */

import type { AdapterParseResult, LinkType, NormalizedProduct, SourceInfo } from "../types.js";

export interface AdapterContext {
  sourceInfo: SourceInfo;
  html: string;
  url: string;
}

export abstract class BaseAdapter {
  abstract readonly platform: string;

  /** Whether this adapter supports the given URL. */
  abstract supports(url: string): boolean;

  /** Parse a single product page. */
  abstract parseProduct(ctx: AdapterContext): Promise<NormalizedProduct>;

  /** Parse a list/category page - extract multiple products. */
  abstract parseList(ctx: AdapterContext): Promise<NormalizedProduct[]>;

  /** Route to product or list parser based on link type. */
  async parse(ctx: AdapterContext, linkType: LinkType): Promise<AdapterParseResult> {
    const products =
      linkType === "product"
        ? [await this.parseProduct(ctx)]
        : linkType === "list" || linkType === "category"
          ? await this.parseList(ctx)
          : [];

    if (products.length === 0 && linkType !== "unknown") {
      throw new Error(`${this.platform} adapter: failed to extract products from ${linkType} page`);
    }

    return {
      products,
      linkType,
      sourceInfo: ctx.sourceInfo,
    };
  }

  protected toNormalized(
    raw: Partial<NormalizedProduct>,
    sourceInfo: SourceInfo,
    sourceUrl: string,
    affiliateUrl: string
  ): NormalizedProduct {
    return {
      source_platform: sourceInfo.platform,
      source_domain: sourceInfo.domain,
      source_url: sourceUrl,
      canonical_name: raw.canonical_name ?? raw.display_title ?? "Unknown",
      display_title: raw.display_title ?? raw.canonical_name ?? "Unknown",
      brand: raw.brand ?? "",
      category: raw.category ?? "",
      price: raw.price ?? "",
      currency: raw.currency ?? sourceInfo.currency,
      image: raw.image ?? "",
      affiliate_url: affiliateUrl,
      language: sourceInfo.language,
      locale: sourceInfo.locale,
    };
  }
}
