/**
 * Generates JSON-LD from workflow output. Used when publisher_output has no schema
 * (e.g. review not approved). Always produces valid Article + ItemList schema.
 */

type OutputData = Record<string, unknown>;

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);
}

function getPublisherLike(output: OutputData): {
  title?: string;
  metaDescription?: string;
  excerpt?: string;
  html?: string;
  faq?: Array<{ question: string; answer: string }>;
  publishedAt?: string;
} {
  const pub = output.publisher_output as Record<string, unknown> | undefined;
  const seo = output.seo_output as Record<string, unknown> | undefined;
  const writer = output.writer_output as Record<string, unknown> | undefined;

  const title = (pub?.title as string) ?? (seo?.title as string) ?? (writer?.slug as string) ?? "";
  const metaDesc = (pub?.metaDescription as string) ?? (seo?.metaDescription as string) ?? "";
  const html = (pub?.html as string) ?? (pub?.finalContent as string) ?? (writer?.content as string) ?? "";
  const excerpt = (pub?.excerpt as string) ?? metaDesc ?? stripHtml(html);
  const faq = pub?.faq as Array<{ question: string; answer: string }> | undefined;
  const publishedAt = pub?.publishedAt as string | undefined;

  return { title, metaDescription: metaDesc, excerpt, html, faq, publishedAt };
}

function getWriterProducts(output: OutputData): Array<{
  name: string;
  reasoning?: string;
  bestFor?: string;
  affiliate_url?: string;
}> {
  const writer = output.writer_output as Record<string, unknown> | undefined;
  const products = writer?.products as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(products)) return [];
  return products.map((p) => ({
    name: String(p.name ?? ""),
    reasoning: p.reasoning as string | undefined,
    bestFor: p.bestFor as string | undefined,
    affiliate_url: p.affiliate_url as string | undefined,
  }));
}

function getProductGrounding(output: OutputData): Array<{ name: string; brand?: string }> {
  const pg =
    (output.product_grounding_output as Record<string, unknown> | undefined) ??
    (output.product_grounding as Record<string, unknown> | undefined);
  const products = pg?.products as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(products)) return [];
  return products.map((p) => ({
    name: String(p.name ?? ""),
    brand: p.brand as string | undefined,
  }));
}

function getLocale(output: OutputData): string | undefined {
  const localeConfig = output.locale_config as Record<string, unknown> | undefined;
  return localeConfig?.locale as string | undefined;
}

export function generateJsonLdFromOutput(
  output: OutputData,
  options?: { baseUrl?: string; siteName?: string }
): object {
  const publisher = getPublisherLike(output);
  const writerProducts = getWriterProducts(output);
  const productGrounding = getProductGrounding(output);
  const locale = getLocale(output);
  const slug = output.slug as string | undefined;
  const baseUrl = options?.baseUrl ?? (typeof window !== "undefined" ? window.location.origin : "");
  const canonicalUrl = slug ? `${baseUrl.replace(/\/$/, "")}/blog/${slug}` : undefined;

  const graph: object[] = [];
  const datePublished =
    publisher.publishedAt ?? new Date().toISOString().split("T")[0] + "T00:00:00Z";

  const article: Record<string, unknown> = {
    "@type": "Article",
    headline: publisher.title ?? "",
    description: publisher.metaDescription ?? publisher.excerpt ?? stripHtml(publisher.html ?? ""),
    datePublished,
  };

  if (locale) article.inLanguage = locale;
  if (canonicalUrl) {
    article.url = canonicalUrl;
    article.mainEntityOfPage = { "@type": "WebPage", "@id": canonicalUrl };
  }
  if (options?.siteName) {
    article.publisher = { "@type": "Organization", name: options.siteName };
  }

  graph.push(article);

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
      if (wp.affiliate_url) {
        product.offers = { "@type": "Offer", url: wp.affiliate_url };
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

  if (publisher.faq && publisher.faq.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: publisher.faq.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}
