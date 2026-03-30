/**
 * Amazon product and list adapter.
 */

import * as cheerio from "cheerio";
import { BaseAdapter, type AdapterContext } from "./baseAdapter.js";
import type { NormalizedProduct } from "../types.js";

const AMAZON_DOMAINS = /amazon\.(com|co\.uk|de|fr|it|es|com\.tr)(\.[a-z]{2})?$/i;

export class AmazonAdapter extends BaseAdapter {
  readonly platform = "amazon";

  supports(url: string): boolean {
    try {
      const host = new URL(url.startsWith("http") ? url : `https://${url}`).hostname;
      return AMAZON_DOMAINS.test(host);
    } catch {
      return false;
    }
  }

  async parseProduct(ctx: AdapterContext): Promise<NormalizedProduct> {
    const $ = cheerio.load(ctx.html);
    const url = ctx.url;

    const asinMatch = url.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})/i);
    const asin = asinMatch?.[1] ?? "";

    const title =
      $("#productTitle").text().trim() ||
      $('meta[name="keywords"]').attr("content")?.split(",")[0]?.trim() ||
      $("h1#title").text().trim() ||
      "";

    const price =
      $(".a-price .a-offscreen").first().text().trim() ||
      $("#priceblock_ourprice").text().trim() ||
      $("#priceblock_dealprice").text().trim() ||
      $('[data-a-color="price"] .a-offscreen').first().text().trim() ||
      "";

    const brand =
      $("#bylineInfo").text().replace(/^Visit the | Store$|^Brand: /gi, "").trim() ||
      $('a#brand').text().trim() ||
      $('[data-feature-name="bylineInfo"] a').text().trim() ||
      "";

    const image = $("#landingImage").attr("src") || $("#imgBlkFront").attr("src") || $("img#ebooksImgBlkFront").attr("src") || "";

    const canonicalName = brand && title ? `${brand} ${title}`.trim() : title || `Amazon ASIN ${asin}`;

    if (!title && !asin) {
      throw new Error("Amazon adapter: could not extract product data - page structure may have changed or content is JS-rendered");
    }

    return this.toNormalized(
      {
        canonical_name: canonicalName,
        display_title: title || canonicalName,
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
    const baseUrl = new URL(ctx.url);
    const products: NormalizedProduct[] = [];

    $('[data-asin]').each((_, el) => {
      const asin = $(el).attr("data-asin");
      if (!asin || asin.length !== 10) return;

      const titleEl = $(el).find("h2 a, .a-link-normal[href*='/dp/']").first();
      const title = titleEl.text().trim();
      const href = titleEl.attr("href");
      if (!title || !href) return;

      const baseOrigin = new URL(ctx.url).origin;
      const productUrl = href.startsWith("http") ? href : `${baseOrigin}${href.startsWith("/") ? href : `/${href}`}`;

      const priceEl = $(el).find(".a-price .a-offscreen").first();
      const price = priceEl.text().trim();

      const img = $(el).find("img").first().attr("src") || "";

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
      const searchResults = $(".s-result-item[data-asin]");
      if (searchResults.length === 0) {
        throw new Error("Amazon list adapter: could not extract products - page may be JS-rendered or structure changed");
      }
    }

    return products;
  }
}
