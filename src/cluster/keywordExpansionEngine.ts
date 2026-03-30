/**
 * Keyword Expansion Engine: generate 10-50 keywords from category/products.
 * Uses AI agent for semantic expansion.
 */

import type { AgentExecutor } from "../agents/agentExecutor.js";
import type { NormalizedProduct, SourceInfo } from "../source/types.js";
import type { KeywordCluster, KeywordClusterItem } from "./types.js";

function extractJson(text: string): string {
  const trimmed = text.trim();
  const codeBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) return codeBlock[1].trim();
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first !== -1 && last > first) return trimmed.slice(first, last + 1);
  return trimmed;
}

export interface KeywordExpansionInput {
  category: string;
  products: NormalizedProduct[];
  sourceInfo: SourceInfo;
  minKeywords?: number;
  maxKeywords?: number;
  currentYear?: string;
}

/**
 * Expand category into keyword cluster via AI agent.
 */
export async function expandKeywords(
  input: KeywordExpansionInput,
  agentExecutor: AgentExecutor
): Promise<KeywordCluster> {
  const {
    category,
    products,
    sourceInfo,
    minKeywords = 10,
    maxKeywords = 50,
    currentYear = new Date().getFullYear().toString(),
  } = input;

  const productNames = products
    .slice(0, 15)
    .map((p) => p.display_title ?? p.canonical_name)
    .filter(Boolean);

  const locale_config = {
    language: sourceInfo.language,
    locale: sourceInfo.locale,
    currency: sourceInfo.currency,
    market: sourceInfo.market,
  };

  const raw = await agentExecutor.execute("keyword-expander", {
    category,
    productNames: productNames.join(", "),
    currentYear,
    locale_config,
    minKeywords,
    maxKeywords,
  });

  const jsonStr = extractJson(raw);
  let parsed: { keywords?: Array<{ keyword?: string; intent?: string }> };
  try {
    parsed = JSON.parse(jsonStr) as typeof parsed;
  } catch {
    throw new Error(`KeywordExpander: invalid JSON response`);
  }

  const keywords: KeywordClusterItem[] = (parsed.keywords ?? [])
    .filter((k) => k.keyword?.trim())
    .map((k) => ({
      keyword: (k.keyword ?? "").trim(),
      intent: (k.intent ?? "general").trim(),
    }))
    .slice(0, maxKeywords);

  if (keywords.length < minKeywords) {
    throw new Error(
      `KeywordExpander: expected at least ${minKeywords} keywords, got ${keywords.length}`
    );
  }

  return { keywords };
}
