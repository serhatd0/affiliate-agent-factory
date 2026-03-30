/**
 * SEO title and slug generation engine.
 * Diversified patterns, Turkish support, validation, scoring.
 */

import {
  TURKISH_TITLE_PATTERNS,
  ENGLISH_TITLE_PATTERNS,
  type TitlePattern,
  type TitlePatternId,
} from "./titlePatterns.js";
import { generateSlug, extractKeywordCore } from "./slugGenerator.js";
import { scoreTitle, shouldRegenerateTitle, type TitleScore } from "./titleScorer.js";

export interface TitleGeneratorInput {
  keyword: string;
  year: string;
  language: string;
  /** Use count in title only when deterministic and article covers exactly this many */
  productCount?: number;
  /** If false, avoid count-based patterns when count is variable */
  countIsDeterministic?: boolean;
}

export interface TitleGeneratorOutput {
  seo_title: string;
  meta_title: string;
  slug: string;
  title_pattern_used: TitlePatternId;
  score?: TitleScore;
}

function pickPattern(
  language: string,
  productCount?: number,
  countIsDeterministic?: boolean
): TitlePattern {
  const patterns = language === "tr" ? TURKISH_TITLE_PATTERNS : ENGLISH_TITLE_PATTERNS;
  const useCount = countIsDeterministic === true && productCount != null && productCount > 0;

  const candidates = useCount
    ? patterns
    : patterns.filter((p) => !p.usesCount);

  if (candidates.length === 0) {
    return patterns[0];
  }

  const idx = Math.floor(Math.random() * candidates.length) % candidates.length;
  return candidates[idx];
}

function applyPattern(
  pattern: TitlePattern,
  keywordCore: string,
  year: string,
  productCount?: number
): string {
  let out = pattern.template
    .replace("{keyword}", keywordCore)
    .replace("{year}", year)
    .replace("{count}", String(productCount ?? 10));
  return out.replace(/\s+/g, " ").trim();
}

/**
 * Generate SEO title and slug with diversified patterns.
 */
export function generateTitleAndSlug(input: TitleGeneratorInput): TitleGeneratorOutput {
  const { keyword, year, language, productCount, countIsDeterministic } = input;
  const keywordCore = extractKeywordCore(keyword);

  const pattern = pickPattern(language, productCount, countIsDeterministic);
  const seoTitle = applyPattern(pattern, keywordCore, year, productCount);

  const slug = generateSlug(keyword, year);

  const score = scoreTitle(seoTitle, keyword, productCount);

  return {
    seo_title: seoTitle,
    meta_title: seoTitle,
    slug,
    title_pattern_used: pattern.id,
    score,
  };
}

/**
 * Validate Turkish SEO title: natural, 45-65 chars, no keyword stuffing.
 */
export function validateTurkishTitle(title: string, keyword: string): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  const len = title.length;

  if (len < 45) issues.push("Title too short (45-65 preferred)");
  if (len > 70) issues.push("Title too long (45-65 preferred)");

  const keywordWords = keyword.toLowerCase().split(/\s+/).filter(Boolean);
  const firstKeyword = keywordWords[0];
  if (firstKeyword && !title.toLowerCase().includes(firstKeyword)) {
    issues.push("Primary keyword missing from title");
  }

  const enIyiMatches = title.match(/en\s+iyi/gi);
  if (enIyiMatches && enIyiMatches.length > 1) {
    issues.push("Repetitive 'en iyi' - diversify phrasing");
  }

  if (/^En İyi 10\s+/i.test(title)) {
    issues.push("Overused 'En İyi 10' pattern - use a different pattern");
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

export { shouldRegenerateTitle, scoreTitle };
export type { TitleScore };
