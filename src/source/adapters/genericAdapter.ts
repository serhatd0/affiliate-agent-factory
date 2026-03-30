/**
 * Generic fallback adapter for unknown platforms.
 * Extracts minimal product data from common meta tags and structure.
 */

import * as cheerio from "cheerio";
import { BaseAdapter, type AdapterContext } from "./baseAdapter.js";
import type { NormalizedProduct } from "../types.js";

export class GenericAdapter extends BaseAdapter {
  readonly platform = "generic";

  supports(_url: string): boolean {
    return true;
  }

  async parseProduct(ctx: AdapterContext): Promise<NormalizedProduct> {
    const $ = cheerio.load(ctx.html);
    const url = ctx.url;

    const title =
      $('meta[property="og:title"]').attr("content")?.trim() ||
      $("h1").first().text().trim() ||
      $("title").text().trim() ||
      "";

    const price =
      $('meta[property="product:price:amount"]').attr("content")?.trim() ||
      $('meta[property="og:price:amount"]').attr("content")?.trim() ||
      $("[itemprop='price']").attr("content") ||
      $(".price, .product-price").first().text().trim() ||
      "";

    const brand = $('meta[property="product:brand"]').attr("content")?.trim() || $("[itemprop='brand']").text().trim() || "";

    const image = $('meta[property="og:image"]').attr("content") || $("img[itemprop='image']").attr("src") || "";

    const canonicalName = brand && title ? `${brand} ${title}`.trim() : title || "Unknown Product";

    if (!title) {
      throw new Error("Generic adapter: could not extract product data - no title or og:title found");
    }

    return this.toNormalized(
      {
        canonical_name: canonicalName,
        display_title: title,
        brand,
        category: "",
        price,
        image,
      },
      ctx.sourceInfo,
      url,
      url
    );
  }

  async parseList(ctx: AdapterContext): Promise<NormalizedProduct[]> {
    const $ = cheerio.load(ctx.html);
    const baseHost = new URL(ctx.url).origin;
    const products: NormalizedProduct[] = [];

    $('a[href*="-p-"], a[href*="/dp/"], a[href*="product"], a[itemprop="url"]').each((_, el) => {
      const href = $(el).attr("href");
      if (!href || href.startsWith("#") || href.startsWith("javascript:")) return;

      const title =
        $(el).find("h2, h3, .product-name, .title").text().trim() ||
        $(el).attr("title") ||
        $(el).text().trim();
      if (!title || title.length < 3) return;

      const productUrl = href.startsWith("http") ? href : `${baseHost}${href.startsWith("/") ? "" : "/"}${href}`;

      const priceEl = $(el).closest(".product, .item, .card").find(".price, .product-price");
      const price = priceEl.first().text().trim();

      const img = $(el).closest(".product, .item, .card").find("img").first().attr("src") || "";

      products.push(
        this.toNormalized(
          {
            canonical_name: title,
            display_title: title,
            brand: "",
            category: "",
            price,
            image: img,
          },
          ctx.sourceInfo,
          productUrl,
          productUrl
        )
      );
    });

    if (products.length === 0) {
      throw new Error("Generic list adapter: could not extract products - no product links found");
    }

    return products;
  }
}
