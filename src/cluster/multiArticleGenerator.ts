/**
 * Multi Article Generator: run workflow per cluster article with same products.
 */

import { readFile } from "node:fs/promises";
import type { WorkflowRunner } from "../runner/workflowRunner.js";
import type { NormalizedProduct, SourceInfo } from "../source/types.js";
import { buildAffiliateMap } from "../normalization/buildAffiliateMap.js";
import type { ContentCluster, ClusterArticleOutline } from "./types.js";

export interface MultiArticleGeneratorInput {
  contentCluster: ContentCluster;
  products: NormalizedProduct[];
  sourceInfo: SourceInfo;
  sourceUrl?: string;
  tenant_id?: string;
  site_id?: string;
  inputJobId?: string;
}

export interface MultiArticleGeneratorOutput {
  outputPaths: string[];
  clusterSummary: {
    keywords: string[];
    slugs: string[];
    paths: string[];
  };
}

function buildClusterResearch(outline: ClusterArticleOutline, language: string): Record<string, unknown> {
  const sections = outline.sections.map((s) => s.heading);
  const isTr = language === "tr";
  const isSingleProduct = !sections.some(
    (h) => h.includes("Karşılaştırma") || h.includes("Comparison")
  );
  if (isSingleProduct) {
    return {
      contentAngle: isTr ? `${outline.keyword} için detaylı inceleme ve rehber` : `Detailed review and guide for ${outline.keyword}`,
      topicsToCover: sections,
      readerQuestions: isTr
        ? ["Ürün kimlere uygun?", "Değer mi?", "Nasıl kullanılır?"]
        : ["Who is this product for?", "Is it worth it?", "How to use it?"],
      comparisonDimensions: [] as string[],
      toneAndAudience: isTr ? "Satın alma kararı verecek okuyuculara yönelik, bilgilendirici ton" : "Informative tone for readers making purchase decisions",
      sourcesToCite: ["Manufacturer specs", "Retailer product pages"],
      summary: isTr ? `${outline.keyword} konulu tek ürün rehberi. Karşılaştırma yok.` : `Single-product guide for ${outline.keyword}. No comparison.`,
    };
  }
  return {
    contentAngle: isTr ? `${outline.keyword} için detaylı karşılaştırma ve öneriler` : `Detailed comparison and recommendations for ${outline.keyword}`,
    topicsToCover: sections,
    readerQuestions: isTr
      ? ["Hangi model bana uygun?", "Fiyat-performans nasıl?", "Karşılaştırma kriterleri neler?"]
      : ["Which model fits me?", "What's the best value?", "What are the comparison criteria?"],
    comparisonDimensions: isTr ? ["fiyat", "performans", "özellikler"] : ["price", "performance", "features"],
    toneAndAudience: isTr ? "Satın alma kararı verecek okuyuculara yönelik, bilgilendirici ton" : "Informative tone for readers making purchase decisions",
    sourcesToCite: ["Manufacturer specs", "Retailer product pages"],
    summary: isTr ? `${outline.keyword} konulu rehber. Öne çıkan modeller, karşılaştırma tablosu ve detaylı incelemeler.` : `Guide for ${outline.keyword}. Top picks, comparison table, and detailed reviews.`,
  };
}

/**
 * Generate multiple articles from content cluster.
 */
export async function generateMultiArticles(
  input: MultiArticleGeneratorInput,
  workflowRunner: WorkflowRunner,
  workflowPath: string
): Promise<MultiArticleGeneratorOutput> {
  const { contentCluster, products, sourceInfo, sourceUrl, tenant_id, site_id, inputJobId } = input;
  const affiliate_links = buildAffiliateMap(products);
  const outputPaths: string[] = [];
  const slugs: string[] = [];
  const keywords: string[] = [];

  const tenantId = tenant_id ?? "default";
  const siteId = site_id ?? "default";
  process.env.AFF_TENANT_ID = tenantId;

  const useConvex = !!(process.env.CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL);
  const queue = useConvex ? await import("../convex/queue.js") : await import("../queue/queueDb.js");
  const articleRepo = useConvex ? await import("../convex/articles.js") : await import("../db/articleRepository.js");

  let articleJobIds: string[] = [];
  if (inputJobId) {
    const kw = contentCluster.articles.map((a) => a.keyword);
    articleJobIds = await queue.createArticleJobsPending(inputJobId, kw);
  }

  for (let i = 0; i < contentCluster.articles.length; i++) {
    const article = contentCluster.articles[i];
    const clusterResearch = buildClusterResearch(article, sourceInfo.language);

    const path = await workflowRunner.run({
      keyword: article.keyword,
      affiliate_links,
      source_url: sourceUrl,
      pipeline_products: products,
      force_language: sourceInfo.language,
      force_locale: sourceInfo.locale,
      cluster_research: clusterResearch,
      cluster_context: {
        articleSlugs: contentCluster.articles.map((a) =>
          a.keyword.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")
        ),
        currentKeyword: article.keyword,
        clusterMap: contentCluster.clusterMap,
      },
      cluster_outline: article,
      workflowPathOverride: workflowPath,
    });

    outputPaths.push(path);
    const slug = path.split(/[/\\]/).pop()?.replace(".json", "") ?? article.keyword;
    slugs.push(slug);
    keywords.push(article.keyword);

    if (inputJobId && articleJobIds[i]) {
      await queue.completeArticleJob(articleJobIds[i], path);
    }

    try {
      const raw = await readFile(path, "utf-8");
      const data = JSON.parse(raw) as Record<string, unknown>;
      const seo = data.seo_output as { title?: string; slug?: string } | undefined;
      const writer = data.writer_output as { content?: string } | undefined;
      const pub = data.publisher_output as { html?: string; finalContent?: string } | undefined;
      const title = (seo?.title as string) ?? slug;
      const html =
        (pub?.html as string) ?? (pub?.finalContent as string) ?? (writer?.content as string) ?? "";
      const articleJobId = articleJobIds[i];
      if (articleJobId) {
        await articleRepo.insertArticle({
          article_job_id: articleJobId,
          tenant_id: tenantId,
          site_id: siteId,
          title,
          slug,
          html,
          meta: JSON.stringify(data),
          status: "draft",
        });
      }
    } catch {
      // File may not exist yet or parse error - skip DB persist
    }
  }

  return {
    outputPaths,
    clusterSummary: { keywords, slugs, paths: outputPaths },
  };
}
