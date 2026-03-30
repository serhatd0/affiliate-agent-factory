#!/usr/bin/env node
/**
 * Run workflow from source URL.
 * Parses URL (resolve → detect → fetch → parse), then runs article workflow.
 * Fails clearly on parse/resolution errors - no silent fallback to keyword-only.
 *
 * List mode: one article per product + optional roundup.
 * Product mode: 4 articles (inceleme, kullanım rehberi, alınır mı, kimler için).
 */

import "dotenv/config";
import { join } from "node:path";
import { config, validateConfig } from "../config/config.js";
import { OpenAIProvider } from "./llm/openaiProvider.js";
import { AgentExecutor } from "./agents/agentExecutor.js";
import { OutputWriter } from "./storage/outputWriter.js";
import { DebugOutputWriter } from "./storage/debugOutputWriter.js";
import { WorkflowRunner } from "./runner/workflowRunner.js";
import { runProductDataPipeline, ExtractionError } from "./pipeline/index.js";
import type { ArticleJob } from "./source/types.js";
import { buildSingleProductContentCluster, generateMultiArticles } from "./cluster/index.js";

function slugify(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

async function main(): Promise<void> {
  validateConfig();

  const sourceUrl = process.env.SOURCE_URL?.trim();
  if (!sourceUrl) {
    console.error("[Affiliate Agent Factory] SOURCE_URL is required for URL mode");
    process.exit(1);
  }

  if (process.env.CLUSTER_MODE === "true") {
    const { runCluster } = await import("./runClusterFromUrl.js");
    await runCluster();
    return;
  }

  const generateIndividual = process.env.GENERATE_INDIVIDUAL_ARTICLES !== "false";
  const generateRoundup = process.env.GENERATE_ROUNDUP_ARTICLE === "true";

  console.log("[Affiliate Agent Factory] Running product data pipeline (source_url_mode)...", sourceUrl);

  let pipelineResult;
  try {
    pipelineResult = await runProductDataPipeline({
      mode: "source_url_mode",
      source_url: sourceUrl,
    });
  } catch (err) {
    if (err instanceof ExtractionError) {
      console.error(`[Affiliate Agent Factory] ExtractionError [${err.stage}]:`, err.message);
      process.exit(1);
    }
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Affiliate Agent Factory] Pipeline failed:", msg);
    process.exit(1);
  }

  const { products, sourceInfo } = pipelineResult;
  const mode = products.length === 1 ? "product" : "list";
  const listSourceUrl = mode === "list" ? sourceUrl : undefined;

  console.log("[Affiliate Agent Factory] Detected mode:", mode);
  console.log("[Affiliate Agent Factory] Resolved source domain:", sourceInfo.domain);
  console.log("[Affiliate Agent Factory] Number of extracted products:", products.length);

  if (products.length === 0) {
    console.error("[Affiliate Agent Factory] No products extracted from URL");
    process.exit(1);
  }

  const llmProvider = new OpenAIProvider({
    apiKey: config.openai.apiKey,
    model: config.openai.model,
    baseURL: config.openai.baseURL,
  });

  const agentExecutor = new AgentExecutor({
    llmProvider,
    agentsDir: config.paths.agents,
  });

  const outputWriter = new OutputWriter({
    outputsDir: config.paths.outputs,
  });

  const debugOutputWriter = new DebugOutputWriter({
    outputsDir: config.paths.outputs,
  });

  const workflowRunner = new WorkflowRunner({
    workflowPath: join(config.paths.workflows, "affiliate-article-workflow.json"),
    inputsPath: join(config.paths.inputs, "sample-keywords.json"),
    agentExecutor,
    outputWriter,
    debugOutputWriter,
    schemasDir: config.paths.schemas,
  });

  const outputPaths: string[] = [];

  if (mode === "product") {
    const productName = products[0].display_title || products[0].canonical_name;
    const contentCluster = buildSingleProductContentCluster({
      productName,
      sourceInfo,
    });
    const clusterWorkflowPath = join(config.paths.workflows, "affiliate-cluster-workflow.json");
    const result = await generateMultiArticles(
      {
        contentCluster,
        products,
        sourceInfo,
        sourceUrl,
      },
      workflowRunner,
      clusterWorkflowPath
    );
    outputPaths.push(...result.outputPaths);
    const summarySlug = `single-product-${slugify(productName)}-${Date.now()}`;
    await outputWriter.write(summarySlug, {
      mode: "single_product",
      source_url: sourceUrl,
      product_name: productName,
      article_count: result.outputPaths.length,
      keywords: result.clusterSummary.keywords,
      paths: result.outputPaths,
    } as Record<string, unknown>);
    console.log("[Affiliate Agent Factory] Done. Single product: 4 articles (inceleme, kullanım rehberi, alınır mı, kimler için):", result.outputPaths);
    return;
  }

  if (mode === "list") {
    const individualJobs: ArticleJob[] = [];
    const category = products[0]?.category || "products";

    if (generateIndividual) {
      for (const p of products) {
        individualJobs.push({
          keyword: p.display_title || p.canonical_name,
          product: p,
          affiliate_links: { [p.canonical_name]: p.affiliate_url, [p.display_title]: p.affiliate_url },
          source_url: p.source_url,
          isRoundup: false,
        });
      }

      console.log("[Affiliate Agent Factory] Number of individual article jobs created:", individualJobs.length);

      for (const job of individualJobs) {
        const path = await workflowRunner.run({
          keyword: job.keyword,
          affiliate_links: job.affiliate_links,
          source_url: job.source_url,
          pipeline_products: job.product ? [job.product] : undefined,
        });
        outputPaths.push(path);
      }
    }

    let roundupJob: ArticleJob | undefined;
    if (generateRoundup) {
      const allLinks: Record<string, string> = {};
      for (const p of products) {
        allLinks[p.canonical_name] = p.affiliate_url;
        allLinks[p.display_title] = p.affiliate_url;
      }
      roundupJob = {
        keyword: `best ${category} in ${sourceInfo.market}`,
        products,
        affiliate_links: allLinks,
        source_url: listSourceUrl || sourceUrl,
        isRoundup: true,
      };

      const path = await workflowRunner.run({
        keyword: roundupJob.keyword,
        affiliate_links: roundupJob.affiliate_links,
        source_url: roundupJob.source_url,
        pipeline_products: roundupJob.products,
      });
      outputPaths.push(path);
      console.log("[Affiliate Agent Factory] Roundup article generated:", path);
    } else {
      console.log("[Affiliate Agent Factory] Roundup article not generated (GENERATE_ROUNDUP_ARTICLE != true)");
    }

    if (!generateIndividual && !generateRoundup) {
      console.error(
        "[Affiliate Agent Factory] List mode requires GENERATE_INDIVIDUAL_ARTICLES=true or GENERATE_ROUNDUP_ARTICLE=true"
      );
      process.exit(1);
    }

    if (!generateIndividual && generateRoundup) {
      console.log("[Affiliate Agent Factory] Only roundup article generated (generate_individual_articles=false)");
    }

    const summarySlug = `list-mode-${slugify(sourceInfo.domain)}-${Date.now()}`;
    const summaryPath = await outputWriter.write(summarySlug, {
      mode: "list",
      list_source_url: listSourceUrl || sourceUrl,
      source_domain: sourceInfo.domain,
      products: products.map((p) => ({
        canonical_name: p.canonical_name,
        source_url: p.source_url,
        affiliate_url: p.affiliate_url,
      })),
      individual_article_jobs: individualJobs.map((j) => ({
        keyword: j.keyword,
        source_url: j.source_url,
        isRoundup: false,
      })),
      roundup_article_job: roundupJob
        ? {
            keyword: roundupJob.keyword,
            source_url: roundupJob.source_url,
            isRoundup: true,
          }
        : undefined,
      output_paths: outputPaths,
    } as Record<string, unknown>);

    console.log("[Affiliate Agent Factory] Done. Outputs:", outputPaths.length);
    console.log("[Affiliate Agent Factory] Summary:", summaryPath);
  }
}

main().catch((err) => {
  console.error("[Affiliate Agent Factory] Error:", err.message);
  process.exit(1);
});
