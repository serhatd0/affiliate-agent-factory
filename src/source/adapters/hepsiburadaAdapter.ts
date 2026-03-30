/**
 * Hepsiburada product and list adapter.
 */

import * as cheerio from "cheerio";
import { BaseAdapter, type AdapterContext } from "./baseAdapter.js";
import type { NormalizedProduct } from "../types.js";

const HEPSIBURADA_DOMAIN = /(?:www\.)?hepsiburada\.com$/i;
const HEPSIBURADA_SHORT = /^app\.hb\.biz$/i;

export class HepsiburadaAdapter extends BaseAdapter {
  readonly platform = "hepsiburada";

  supports(url: string): boolean {
    try {
      const host = new URL(url.startsWith("http") ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, "");
      return HEPSIBURADA_DOMAIN.test(host) || HEPSIBURADA_SHORT.test(host);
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
      throw new Error("Hepsiburada adapter: could not extract product data - page structure may have changed or content is JS-rendered");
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
    const baseOrigin = new URL(ctx.url).origin;
    const products = this.parseListFromNextData(ctx.html, baseOrigin, ctx.sourceInfo) ?? this.parseListFromHtml(ctx.html, baseOrigin, ctx.sourceInfo);

    if (products.length === 0) {
      throw new Error("Hepsiburada list adapter: could not extract products - page may be JS-rendered or structure changed");
    }

    return products;
  }

  private parseListFromNextData(
    html: string,
    baseOrigin: string,
    sourceInfo: AdapterContext["sourceInfo"]
  ): NormalizedProduct[] | null {
    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
    if (!match) return null;

    try {
      const data = JSON.parse(match[1]) as Record<string, unknown>;
      const productList = this.extractProductListFromNextData(data);
      if (!productList?.length) return null;

      const result: NormalizedProduct[] = [];
      for (const p of productList) {
        const name = String(p.productName ?? p.name ?? p.title ?? p.productTitle ?? "").trim();
        const url = String(p.url ?? p.link ?? p.productUrl ?? p.productLink ?? p.slug ?? "").trim();
        if (!name || !url) continue;

        const productUrl = url.startsWith("http") ? url : `${baseOrigin}${url.startsWith("/") ? "" : "/"}${url}`;
        if (productUrl === baseOrigin || productUrl === baseOrigin + "/") continue;
        const price = String(p.price ?? p.salePrice ?? p.discountedPrice ?? "");
        const image = String(p.imageUrl ?? p.image ?? (Array.isArray(p.images) ? p.images[0] : "") ?? "");
        const brand = String(p.brand ?? p.brandName ?? "");

        result.push(
          this.toNormalized(
            {
              canonical_name: brand ? `${brand} ${name}`.trim() : name,
              display_title: name,
              brand,
              category: "",
              price,
              image,
            },
            sourceInfo,
            productUrl,
            productUrl
          )
        );
      }
      return result.length > 0 ? result : null;
    } catch {
      return null;
    }
  }

  private extractProductListFromNextData(data: Record<string, unknown>): Array<Record<string, unknown>> | null {
    const props = data?.props as Record<string, unknown> | undefined;
    const pageProps = props?.pageProps as Record<string, unknown> | undefined;
    const initialData = pageProps?.initialData as Record<string, unknown> | undefined;

    const listing = initialData?.listing as Record<string, unknown> | undefined;
    const list = listing?.productList as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(list)) return list;

    const searchResult = initialData?.searchResult as Record<string, unknown> | undefined;
    const products = searchResult?.products as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(products)) return products;

    const category = initialData?.category as Record<string, unknown> | undefined;
    const catProducts = category?.products as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(catProducts)) return catProducts;

    const rawProducts = initialData?.products as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(rawProducts)) return rawProducts;

    const listDetail = initialData?.listDetail as Record<string, unknown> | undefined;
    const listItems = listDetail?.products as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(listItems)) return listItems;
    const listItemsAlt = listDetail?.items as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(listItemsAlt)) return listItemsAlt;

    const listData = pageProps?.list as Record<string, unknown> | undefined;
    const listProducts = listData?.products as Array<Record<string, unknown>> | undefined;
    if (Array.isArray(listProducts)) return listProducts;

    return null;
  }

  private parseListFromHtml(html: string, baseOrigin: string, sourceInfo: AdapterContext["sourceInfo"]): NormalizedProduct[] {
    const $ = cheerio.load(html);
    const products: NormalizedProduct[] = [];

    $('[data-test-id="product-card"], .product-list-item, .search-item, [class*="product-card"]').each((_, el) => {
      const link = $(el).find("a[href*='-p-'], a[href*='/p-']").first();
      const href = link.attr("href");
      if (!href) return;

      const title = link.find("h3, .product-name, [data-test-id='product-name'], [class*='product-name']").text().trim() || link.attr("title") || link.text().trim();
      if (!title || title.length < 2) return;

      const productUrl = href.startsWith("http") ? href : `${baseOrigin}${href.startsWith("/") ? "" : "/"}${href}`;

      const priceEl = $(el).find("[data-test-id='price-current-price'], .product-price, .price, [class*='price']");
      const price = priceEl.first().text().trim();

      const img = $(el).find("img").first().attr("src") || "";

      const brand = $(el).find("[data-test-id='product-brand'], .product-brand, [class*='brand']").text().trim() || "";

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
          sourceInfo,
          productUrl,
          productUrl
        )
      );
    });

    return products;
  }
}
