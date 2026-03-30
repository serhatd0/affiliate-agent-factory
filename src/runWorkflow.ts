import "dotenv/config";
import { join, basename } from "node:path";
import { config, validateConfig } from "../config/config.js";
import { OpenAIProvider } from "./llm/openaiProvider.js";
import { AgentExecutor } from "./agents/agentExecutor.js";
import { OutputWriter } from "./storage/outputWriter.js";
import { DebugOutputWriter } from "./storage/debugOutputWriter.js";
import { WorkflowRunner } from "./runner/workflowRunner.js";

async function main(): Promise<void> {
  validateConfig();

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

  const keywordOverride = process.env.KEYWORD?.trim();
  const sourceUrlOverride = process.env.SOURCE_URL?.trim();
  const forceLanguageOverride = process.env.FORCE_LANGUAGE?.trim();
  const forceLocaleOverride = process.env.FORCE_LOCALE?.trim();
  let affiliateLinks: Record<string, string> | undefined;
  try {
    affiliateLinks = process.env.AFFILIATE_LINKS ? (JSON.parse(process.env.AFFILIATE_LINKS) as Record<string, string>) : undefined;
  } catch {
    affiliateLinks = undefined;
  }

  if (!keywordOverride && !sourceUrlOverride) {
    console.error("[Affiliate Agent Factory] Girdi gerekli. Aşağıdaki yöntemlerden birini kullanın:\n");
    console.error("  1) SOURCE_URL ile link üzerinden:");
    console.error("     SOURCE_URL=https://... npm run run-from-url\n");
    console.error("  2) KEYWORD + AFFILIATE_LINKS ile:");
    console.error('     KEYWORD="en iyi vantilatör" AFFILIATE_LINKS=\'{"Ürün Adı":"https://..."}\' npm run run-workflow\n');
    console.error("  3) Panel üzerinden: npm run web:dev → Dashboard → link ekle veya workflow çalıştır\n");
    console.error("  4) Link kuyruğu: Panel → Link Kuyruğu → link ekle, Worker çalıştır: npm run worker");
    process.exit(1);
  }

  console.log(
    "[Affiliate Agent Factory] Starting workflow...",
    keywordOverride ? `(keyword: ${keywordOverride})` : "",
    sourceUrlOverride ? `(source: ${sourceUrlOverride})` : "",
    affiliateLinks ? `(affiliate links: ${Object.keys(affiliateLinks).length})` : ""
  );
  const outputPath = await workflowRunner.run({
    keyword: keywordOverride,
    affiliate_links: affiliateLinks,
    source_url: sourceUrlOverride,
    force_language: forceLanguageOverride,
    force_locale: forceLocaleOverride,
  });
  const slug = outputPath ? basename(outputPath, ".json") : "";
  console.log("[AFF_DONE]" + JSON.stringify({ slug }));
  console.log("[Affiliate Agent Factory] Done. Output:", outputPath);

  // Billing: makale başarıyla oluşturulduğunda plan kotasından düş
  if (outputPath) {
    const tenantId = process.env.AFF_TENANT_ID?.trim() || "default";
    const hasConvex = !!(process.env.CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL);
    if (hasConvex) {
      try {
        const { insertBillingEvent } = await import("./convex/billing.js");
        await insertBillingEvent(tenantId, "article_generated", 1);
      } catch (err) {
        console.error("[Affiliate Agent Factory] Billing insert failed:", err);
      }
    }
  }
}

main().catch((err) => {
  console.error("[Affiliate Agent Factory] Error:", err.message);
  process.exit(1);
});
