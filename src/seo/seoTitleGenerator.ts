/**
 * SEO title generator - SEO-optimized title.
 * Deterministic + pattern-based.
 */

import { generateArticleTitle } from "./articleTitleGenerator.js";
import type { ArticleTitleInput } from "./articleTitleGenerator.js";

export interface SeoTitleInput extends ArticleTitleInput {}

export interface SeoTitleOutput {
  seo_title: string;
  title_pattern_used: string;
}

export function generateSeoTitle(input: SeoTitleInput): SeoTitleOutput {
  const result = generateArticleTitle(input);
  return {
    seo_title: result.article_title,
    title_pattern_used: result.title_pattern_used,
  };
}
