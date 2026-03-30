/**
 * SEO title and slug generation engine.
 */

export {
  generateTitleAndSlug,
  validateTurkishTitle,
  shouldRegenerateTitle,
  scoreTitle,
} from "./titleGenerator.js";
export type { TitleGeneratorInput, TitleGeneratorOutput } from "./titleGenerator.js";
export type { TitleScore } from "./titleScorer.js";
export { generateSlug, extractKeywordCore, TURKISH_SLUG_PATTERNS } from "./slugGenerator.js";
export {
  TURKISH_TITLE_PATTERNS,
  ENGLISH_TITLE_PATTERNS,
  AVOID_PATTERNS,
} from "./titlePatterns.js";
export type { TitlePattern, TitlePatternId } from "./titlePatterns.js";
export { generateArticleTitle } from "./articleTitleGenerator.js";
export type { ArticleTitleInput, ArticleTitleOutput } from "./articleTitleGenerator.js";
export { generateSeoTitle } from "./seoTitleGenerator.js";
export type { SeoTitleInput, SeoTitleOutput } from "./seoTitleGenerator.js";
export { generateMetaTitle } from "./metaTitleGenerator.js";
export type { MetaTitleInput, MetaTitleOutput } from "./metaTitleGenerator.js";
export { generateMeta } from "./metaGenerator.js";
export type { MetaGeneratorInput, MetaGeneratorOutput } from "./metaGenerator.js";
