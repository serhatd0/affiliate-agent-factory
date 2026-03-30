#!/usr/bin/env node
/**
 * Run workflow from curated product list input.
 * Direct JSON input - no marketplace parsing.
 *
 * Input: JSON file path via CURATED_INPUT_PATH, or stdin via CURATED_INPUT_JSON
 */

import "dotenv/config";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { config, validateConfig } from "../config/config.js";
import { OpenAIProvider } from "./llm/openaiProvider.js";
import { AgentExecutor } from "./agents/agentExecutor.js";
import { OutputWriter } from "./storage/outputWriter.js";
import { DebugOutputWriter } from "./storage/debugOutputWriter.js";
import { WorkflowRunner } from "./runner/workflowRunner.js";
import { runProductDataPipeline, ExtractionError } from "./pipeline/index.js";
import { validateCuratedInput } from "./source/curatedInput.js";
import type { ArticleJob, NormalizedProduct } from "./source/types.js";

function slugify(s: string): string {
  return s.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

async function loadCuratedInput(): Promise<unknown> {
  const pathEnv = process.env.CURATED_INPUT_PATH?.trim();
  const jsonEnv = process.env.CURATED_INPUT_JSON?.trim();

  if (jsonEnv) {
    try {
      return JSON.parse(jsonEnv) as unknown;
    } catch (err) {
      throw new Error(`CURATED_INPUT_JSON is invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (pathEnv) {
    const fullPath = pathEnv.startsWith("/") ? pathEnv : join(process.cwd(), pathEnv);
    const raw = await readFile(fullPath, "utf-8");
    try {
      return JSON.parse(raw) as unknown;
    } catch (err) {
      throw new Error(`CURATED_INPUT_PATH file is invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  throw new Error("Either CURATED_INPUT_PATH or CURATED_INPUT_JSON env var is required");
}

async function main(): Promise<void> {
  validateConfig();

  console.log("[Affiliate Agent Factory] Loading curated input...");

  const rawInput = await loadCuratedInput();
  const input = validateCuratedInput(rawInput);

  let pipelineResult;
  try {
    pipelineResult = await runProductDataPipeline({
      mode: "curated_product_list_mode",
      keyword: input.keyword,
      affiliate_links: input.affiliate_links,
      curated_products: input.products,
      force_language: input.language,
      force_locale: input.locale,
    });
  } catch (err) {
    if (err instanceof ExtractionError) {
      console.error(`[Affiliate Agent Factory] ExtractionError [${err.stage}]:`, err.message);
      process.exit(1);
    }
    throw err;
  }

  const { products, sourceInfo } = pipelineResult;

  console.log("[Affiliate Agent Factory] Input mode: curated_product_list");
  console.log("[Affiliate Agent Factory] Locale:", `${sourceInfo.language}/${sourceInfo.locale}`, `(${sourceInfo.currency}, ${sourceInfo.market})`);
  console.log("[Affiliate Agent Factory] Number of products:", products.length);
  console.log("[Affiliate Agent Factory] Keyword:", input.keyword);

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
  const affiliateLinks: Record<string, string> = {};
  for (const p of products) {
    affiliateLinks[p.canonical_name] = p.affiliate_url;
    affiliateLinks[p.display_title] = p.affiliate_url;
  }

  if (input.generate_individual_articles) {
    const individualJobs: ArticleJob[] = products.map((p: NormalizedProduct) => ({
      keyword: p.display_title || p.canonical_name,
      product: p,
      affiliate_links: { [p.canonical_name]: p.affiliate_url, [p.display_title]: p.affiliate_url },
      source_url: p.source_url,
      isRoundup: false,
    }));

    console.log("[Affiliate Agent Factory] Number of individual article jobs:", individualJobs.length);

    for (const job of individualJobs) {
      const path = await workflowRunner.run({
        keyword: job.keyword,
        affiliate_links: job.affiliate_links,
        force_language: sourceInfo.language,
        force_locale: sourceInfo.locale,
        pipeline_products: job.product ? [job.product] : undefined,
      });
      outputPaths.push(path);
    }
  }

  if (input.generate_roundup_article) {
    const path = await workflowRunner.run({
      keyword: input.keyword,
      affiliate_links: affiliateLinks,
      force_language: sourceInfo.language,
      force_locale: sourceInfo.locale,
      pipeline_products: products,
    });
    outputPaths.push(path);
    console.log("[Affiliate Agent Factory] Roundup article generated:", path);
  }

  const summarySlug = `curated-${slugify(input.keyword)}-${Date.now()}`;
  await outputWriter.write(summarySlug, {
    mode: "curated_product_list",
    keyword: input.keyword,
    locale: sourceInfo.locale,
    products: products.map((p: NormalizedProduct) => ({ name: p.canonical_name, affiliate_url: p.affiliate_url })),
    output_paths: outputPaths,
  } as Record<string, unknown>);

  console.log("[Affiliate Agent Factory] Done. Outputs:", outputPaths.length);
}

main().catch((err) => {
  console.error("[Affiliate Agent Factory] Error:", err.message);
  process.exit(1);
});
