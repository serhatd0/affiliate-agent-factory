/**
 * Generates JSON-LD structured data for affiliate articles.
 * Output: Article, ItemList (with Product items), and optionally FAQPage.
 */

import { normalizeAffiliateUrl } from "./normalizeAffiliateUrls.js";

export interface PublisherOutput {
  slug?: string;
  title?: string;
  metaDescription?: string;
  excerpt?: string;
  html?: string;
  faq?: Array<{ question: string; answer: string }>;
  publishedAt?: string;
}

export interface WriterProduct {
  name: string;
  category?: string;
  bestFor?: string;
  pros?: string[];
  cons?: string[];
  reasoning?: string;
  affiliate_url?: string;
}

export interface ProductGroundingItem {
  name: string;
  brand?: string;
  model?: string;
  price_range?: string;
}

export interface GenerateJsonLdInput {
  publisher: PublisherOutput;
  writerProducts: WriterProduct[];
  productGrounding?: ProductGroundingItem[];
  canonicalUrl?: string;
  siteName?: string;
  author?: string;
  dateModified?: string;
  /** BCP 47 locale (e.g. tr-TR, en-US) for schema inLanguage */
  locale?: string;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
}

export function generateJsonLd(input: GenerateJsonLdInput): object {
  const { publisher, writerProducts, productGrounding = [], canonicalUrl, siteName, author, dateModified, locale } = input;

  const graph: object[] = [];

  const datePublished = publisher.publishedAt ?? new Date().toISOString().split("T")[0] + "T00:00:00Z";

  const article: Record<string, unknown> = {
    "@type": "Article",
    headline: publisher.title ?? "",
    description: publisher.metaDescription ?? publisher.excerpt ?? stripHtml(publisher.html ?? ""),
    datePublished,
  };

  if (locale) {
    article.inLanguage = locale;
  }

  if (canonicalUrl) {
    article.url = canonicalUrl;
    article.mainEntityOfPage = { "@type": "WebPage", "@id": canonicalUrl };
  }

  if (siteName) {
    article.publisher = {
      "@type": "Organization",
      name: siteName,
    };
  }

  if (author) {
    article.author = { "@type": "Person", name: author };
  }

  if (dateModified) {
    article.dateModified = dateModified;
  }

  graph.push(article);

  // 2. ItemList with Product items (for comparison articles)
  if (writerProducts.length > 0) {
    const groundingMap = new Map(
      productGrounding.map((p) => [p.name.toLowerCase().trim(), p])
    );

    const listItems = writerProducts.map((wp, index) => {
      const grounded = groundingMap.get(wp.name.toLowerCase().trim());
      const product: Record<string, unknown> = {
        "@type": "Product",
        name: wp.name,
        description: wp.reasoning ?? wp.bestFor ?? "",
      };

      if (grounded?.brand) {
        product.brand = { "@type": "Brand", name: grounded.brand };
      }
      const url = wp.affiliate_url ? normalizeAffiliateUrl(wp.affiliate_url) : undefined;
      if (url) {
        product.offers = { "@type": "Offer", url };
      }

      return {
        "@type": "ListItem",
        position: index + 1,
        item: product,
      };
    });

    graph.push({
      "@type": "ItemList",
      numberOfItems: listItems.length,
      itemListElement: listItems,
    });
  }

  // 3. FAQPage (if FAQs exist)
  if (publisher.faq && publisher.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: publisher.faq.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
