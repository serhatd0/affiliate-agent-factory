import "dotenv/config";
import { config, validateConfig } from "../config/config.js";
import { OpenAIProvider } from "./llm/openaiProvider.js";
import { resolvePlaceholders } from "./agents/placeholderResolver.js";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseSource } from "./source/index.js";

async function fetchPageContent(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; AffiliateAgent/1.0)" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return "";
    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const metaMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
      ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
    const title = titleMatch?.[1]?.trim() ?? "";
    const description = metaMatch?.[1]?.trim() ?? "";
    return [title, description].filter(Boolean).join("\n");
  } catch {
    return "";
  }
}

async function main(): Promise<void> {
  validateConfig();
  const sourceUrl = process.env.SOURCE_URL?.trim();
  if (!sourceUrl) {
    console.error(JSON.stringify({ error: "SOURCE_URL is required" }));
    process.exit(1);
  }

  const currentYear = new Date().getFullYear().toString();

  try {
    const parsed = await parseSource(sourceUrl);
    if (parsed.products.length > 0) {
      const affiliate_links: Record<string, string> = {};
      for (const p of parsed.products) {
        affiliate_links[p.canonical_name] = p.affiliate_url;
        affiliate_links[p.display_title] = p.affiliate_url;
      }
      affiliate_links.default = parsed.products[0]?.affiliate_url ?? sourceUrl;

      const category = parsed.products[0]?.category?.trim();
      const lang = parsed.sourceInfo.language;
      const firstProductName = (parsed.products[0]?.display_title ?? parsed.products[0]?.canonical_name ?? "").trim();
      const keyword =
        category && category.length > 2
          ? lang === "tr"
            ? `en iyi ${category} ${currentYear}`
            : `best ${category} ${currentYear}`
          : firstProductName
            ? lang === "tr"
              ? `en iyi ${firstProductName} ${currentYear}`
              : `best ${firstProductName} ${currentYear}`
            : lang === "tr"
              ? `en iyi seçenekler ${currentYear}`
              : `best options ${currentYear}`;

      const output = {
        keyword,
        source_url: sourceUrl,
        affiliate_links,
      };
      console.log(JSON.stringify(output));
      return;
    }
  } catch {
    /* fallback to LLM */
  }

  const pageContent = await fetchPageContent(sourceUrl);
  const promptPath = join(config.paths.agents, "input-preparer.md");
  const rawPrompt = await readFile(promptPath, "utf-8");
  const prompt = resolvePlaceholders(rawPrompt, {
    source_url: sourceUrl,
    page_content: pageContent || "(Page content could not be fetched. Infer from URL only.)",
    currentYear,
  });

  const llm = new OpenAIProvider({
    apiKey: config.openai.apiKey,
    model: config.openai.model,
    baseURL: config.openai.baseURL,
  });

  const response = await llm.generate(prompt + "\n\nRespond with valid JSON only. No markdown, no code blocks.");
  const trimmed = response.trim();
  let jsonStr: string;
  const codeBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlock) {
    jsonStr = codeBlock[1].trim();
  } else {
    const braceMatch = trimmed.match(/\{[\s\S]*\}/);
    jsonStr = braceMatch ? braceMatch[0] : trimmed;
  }
  jsonStr = jsonStr
    .replace(/\u0000/g, "")
    .replace(/[\u201C\u201D]/g, '"'); // smart quotes -> ASCII

  try {
    const parsed = JSON.parse(jsonStr) as { keyword?: string; affiliate_links?: Record<string, string> };
    if (!parsed.keyword) {
      console.error(JSON.stringify({ error: "AI must return keyword" }));
      process.exit(1);
    }
    const output = { ...parsed, source_url: sourceUrl };
    console.log(JSON.stringify(output));
  } catch {
    console.error(JSON.stringify({ error: "AI returned invalid JSON", raw: response }));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
