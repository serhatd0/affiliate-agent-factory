#!/usr/bin/env node
/**
 * Run cluster mode: one product input -> 10-50 articles.
 * Keyword expansion, content cluster, multi-article generation.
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
import {
  detectCategory,
  expandKeywords,
  buildContentCluster,
  buildSingleProductContentCluster,
  generateMultiArticles,
} from "./cluster/index.js";

function slugify(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

export interface RunClusterResult {
  articleCount: number;
  outputPaths: string[];
  summarySlug: string;
}

export interface RunClusterOptions {
  sourceUrl?: string;
  jobId?: string;
}

export async function runCluster(options?: RunClusterOptions): Promise<RunClusterResult | void> {
  validateConfig();

  const sourceUrl = (options?.sourceUrl ?? process.env.SOURCE_URL)?.trim();
  if (!sourceUrl) {
    console.error("[Cluster] SOURCE_URL is required");
    process.exit(1);
  }
  const jobId = options?.jobId ?? process.env.JOB_ID;

  const minArticles = parseInt(process.env.CLUSTER_MIN_ARTICLES ?? "10", 10);
  const maxArticles = parseInt(process.env.CLUSTER_MAX_ARTICLES ?? "50", 10);

  const useConvex = !!(process.env.CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL);

  // Plan limit check before running (when job from queue)
  if (jobId) {
    const queue = useConvex ? await import("./convex/queue.js") : await import("./queue/queueDb.js");
    const planLimit = useConvex ? await import("./convex/planLimit.js") : await import("./db/planLimit.js");
    const job = await queue.getJobById(jobId);
    const tenantId = job?.tenant_id ?? "default";
    const limitCheck = await planLimit.checkArticleLimit(tenantId, maxArticles);
    if (!limitCheck.allowed) {
      await queue.failJob(jobId, limitCheck.message ?? "Plan limit exceeded");
      throw new Error(limitCheck.message ?? "Plan limit exceeded");
    }
  }

  console.log("[Cluster] Running product pipeline...", sourceUrl);

  let pipelineResult;
  try {
    pipelineResult = await runProductDataPipeline({
      mode: "source_url_mode",
      source_url: sourceUrl,
    });
  } catch (err) {
    if (err instanceof ExtractionError) {
      console.error(`[Cluster] ExtractionError [${err.stage}]:`, err.message);
      process.exit(1);
    }
    throw err;
  }

  const { products, sourceInfo } = pipelineResult;
  console.log("[Cluster] Extracted", products.length, "products");

  if (products.length === 0) {
    console.error("[Cluster] No products extracted");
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

  let contentCluster;
  let primaryCategory: string;

  if (products.length === 1) {
    primaryCategory = products[0].category || "products";
    const productName = products[0].display_title || products[0].canonical_name;
    console.log("[Cluster] Single product mode:", productName);
    contentCluster = buildSingleProductContentCluster({
      productName,
      sourceInfo,
    });
  } else {
    const { primaryCategory: cat } = detectCategory(products);
    primaryCategory = cat;
    console.log("[Cluster] Category:", primaryCategory);
    console.log("[Cluster] Expanding keywords...");
    const keywordCluster = await expandKeywords(
      {
        category: primaryCategory,
        products,
        sourceInfo,
        minKeywords: minArticles,
        maxKeywords: maxArticles,
      },
      agentExecutor
    );
    console.log("[Cluster] Generated", keywordCluster.keywords.length, "keywords");
    contentCluster = buildContentCluster({
      keywordCluster,
      products,
      sourceInfo,
      interlinkPerArticle: 3,
    });
  }

  const clusterWorkflowPath = join(config.paths.workflows, "affiliate-cluster-workflow.json");
  console.log("[Cluster] Generating articles...");

  let tenantId: string | undefined;
  let siteId: string | undefined;
  if (jobId) {
    const queue = useConvex ? await import("./convex/queue.js") : await import("./queue/queueDb.js");
    const job = await queue.getJobById(jobId);
    tenantId = job?.tenant_id ?? undefined;
    siteId = job?.site_id ?? undefined;
  }

  const result = await generateMultiArticles(
    {
      contentCluster,
      products,
      sourceInfo,
      sourceUrl,
      tenant_id: tenantId,
      site_id: siteId,
      inputJobId: jobId ?? undefined,
    },
    workflowRunner,
    clusterWorkflowPath
  );

  const summarySlug = `cluster-${slugify(primaryCategory)}-${Date.now()}`;
  const summaryTenantId = tenantId ?? "default";
  await outputWriter.write(summarySlug, {
    mode: "cluster",
    tenant_id: summaryTenantId,
    source_url: sourceUrl,
    category: primaryCategory,
    product_count: products.length,
    article_count: result.outputPaths.length,
    keywords: result.clusterSummary.keywords,
    slugs: result.clusterSummary.slugs,
    paths: result.clusterSummary.paths,
  });

  console.log("[Cluster] Done. Generated", result.outputPaths.length, "articles");
  console.log("[Cluster] Summary:", `${summarySlug}.json`);

  if (jobId) {
    const queue = useConvex ? await import("./convex/queue.js") : await import("./queue/queueDb.js");
    const billing = useConvex ? await import("./convex/billing.js") : await import("./db/billingRepository.js");
    const audit = useConvex ? await import("./convex/audit.js") : await import("./db/auditRepository.js");

    await queue.completeJob(jobId, result.outputPaths.length, result.outputPaths, summarySlug);
    await queue.addArticleJobs(jobId, result.clusterSummary.keywords, result.outputPaths);

    const job = await queue.getJobById(jobId);
    const tId = job?.tenant_id ?? "default";
    await billing.insertBillingEvent(tId, "article_generated", result.outputPaths.length);
    await audit.insertAuditLog({
      tenant_id: tId,
      action: "job_completed",
      resource: `job:${jobId}`,
      details: {
        article_count: result.outputPaths.length,
        summary_slug: summarySlug,
      },
    });
  }

  return {
    articleCount: result.outputPaths.length,
    outputPaths: result.outputPaths,
    summarySlug,
  };
}

async function main(): Promise<void> {
  const jobId = process.env.JOB_ID;
  const sourceUrl = process.env.SOURCE_URL?.trim();
  const useConvex = !!(process.env.CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL);
  if (jobId && sourceUrl) {
    const queue = useConvex ? await import("./convex/queue.js") : await import("./queue/queueDb.js");
    const audit = useConvex ? await import("./convex/audit.js") : await import("./db/auditRepository.js");
    try {
      await runCluster({ sourceUrl, jobId });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await queue.failJob(jobId, msg);
      const job = await queue.getJobById(jobId);
      await audit.insertAuditLog({
        tenant_id: job?.tenant_id ?? "default",
        action: "job_failed",
        resource: `job:${jobId}`,
        details: { error: msg },
      });
      throw err;
    }
  } else {
    await runCluster();
  }
}

main().catch((err) => {
  console.error("[Cluster] Error:", err.message);
  process.exit(1);
});
