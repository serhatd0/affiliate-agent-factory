/**
 * N11 product and list adapter.
 */

import * as cheerio from "cheerio";
import { BaseAdapter, type AdapterContext } from "./baseAdapter.js";
import type { NormalizedProduct } from "../types.js";

const N11_DOMAIN = /n11\.com$/i;

export class N11Adapter extends BaseAdapter {
  readonly platform = "n11";

  supports(url: string): boolean {
    try {
      const host = new URL(url.startsWith("http") ? url : `https://${url}`).hostname;
      return N11_DOMAIN.test(host);
    } catch {
      return false;
    }
  }

  async parseProduct(ctx: AdapterContext): Promise<NormalizedProduct> {
    const $ = cheerio.load(ctx.html);
    const url = ctx.url;

    const title =
      $('h1[data-test-id="product-name"]').text().trim() ||
      $("h1.product-name").text().trim() ||
      $('meta[property="og:title"]').attr("content")?.trim() ||
      "";

    const price =
      $('[data-test-id="price-current-price"]').text().trim() ||
      $(".product-price").first().text().trim() ||
      $('meta[property="product:price:amount"]').attr("content")?.trim() ||
      "";

    const brand =
      $('a[data-test-id="product-brand"]').text().trim() ||
      $(".product-brand").text().trim() ||
      $('meta[property="product:brand"]').attr("content")?.trim() ||
      "";

    const image =
      $('img[data-test-id="product-image"]').attr("src") ||
      $(".product-image img").first().attr("src") ||
      $('meta[property="og:image"]').attr("content") ||
      "";

    const category = $(".breadcrumb a").last().text().trim() || "";

    const canonicalName = brand && title ? `${brand} ${title}`.trim() : title;

    if (!title) {
      throw new Error("N11 adapter: could not extract product data - page structure may have changed or content is JS-rendered");
    }

    return this.toNormalized(
      {
        canonical_name: canonicalName,
        display_title: title,
        brand,
        category,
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

    $('[data-test-id="product-card"], .product-list-item, .search-item').each((_, el) => {
      const link = $(el).find("a[href*='-p-']").first();
      const href = link.attr("href");
      if (!href) return;

      const title = link.find("h3, .product-name, [data-test-id='product-name']").text().trim() || link.text().trim();
      if (!title) return;

      const productUrl = href.startsWith("http") ? href : `${baseHost}${href.startsWith("/") ? "" : "/"}${href}`;

      const priceEl = $(el).find("[data-test-id='price-current-price'], .product-price, .price");
      const price = priceEl.first().text().trim();

      const img = $(el).find("img").first().attr("src") || "";

      const brand = $(el).find("[data-test-id='product-brand'], .product-brand").text().trim() || "";

      products.push(
        this.toNormalized(
          {
            canonical_name: title,
            display_title: title,
            brand,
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
      const cards = $('[data-test-id="product-card"], .product-list-item');
      if (cards.length === 0) {
        throw new Error("N11 list adapter: could not extract products - page may be JS-rendered or structure changed");
      }
    }

    return products;
  }
}
