/**
 * Article title generator - main article title.
 * Deterministic + pattern-based.
 */

import {
  TURKISH_TITLE_PATTERNS,
  ENGLISH_TITLE_PATTERNS,
  type TitlePattern,
  type TitlePatternId,
} from "./titlePatterns.js";
import { extractKeywordCore } from "./slugGenerator.js";

export interface ArticleTitleInput {
  keyword: string;
  year: string;
  language: string;
  productCount?: number;
  countIsDeterministic?: boolean;
}

export interface ArticleTitleOutput {
  article_title: string;
  title_pattern_used: TitlePatternId;
}

function pickPattern(
  language: string,
  productCount?: number,
  countIsDeterministic?: boolean
): TitlePattern {
  const patterns = language === "tr" ? TURKISH_TITLE_PATTERNS : ENGLISH_TITLE_PATTERNS;
  const useCount = countIsDeterministic === true && productCount != null && productCount > 0;
  const candidates = useCount ? patterns : patterns.filter((p) => !p.usesCount);
  if (candidates.length === 0) return patterns[0];
  const idx = Math.floor(Math.random() * candidates.length) % candidates.length;
  return candidates[idx];
}

function applyPattern(
  pattern: TitlePattern,
  keywordCore: string,
  year: string,
  productCount?: number
): string {
  return pattern.template
    .replace("{keyword}", keywordCore)
    .replace("{year}", year)
    .replace("{count}", String(productCount ?? 10))
    .replace(/\s+/g, " ")
    .trim();
}

export function generateArticleTitle(input: ArticleTitleInput): ArticleTitleOutput {
  const { keyword, year, language, productCount, countIsDeterministic } = input;
  const keywordCore = extractKeywordCore(keyword);
  const pattern = pickPattern(language, productCount, countIsDeterministic);
  const article_title = applyPattern(pattern, keywordCore, year, productCount);
  return { article_title, title_pattern_used: pattern.id };
}
