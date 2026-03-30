/**
 * Cluster layer: keyword expansion, content cluster, multi-article.
 */

export { detectCategory } from "./categoryDetector.js";
export { expandKeywords } from "./keywordExpansionEngine.js";
export type { KeywordExpansionInput } from "./keywordExpansionEngine.js";
export { buildContentCluster, buildSingleProductContentCluster, SINGLE_PRODUCT_INTENTS } from "./contentClusterBuilder.js";
export type { ContentClusterBuilderInput, SingleProductClusterInput } from "./contentClusterBuilder.js";
export { generateMultiArticles } from "./multiArticleGenerator.js";
export type { MultiArticleGeneratorInput, MultiArticleGeneratorOutput } from "./multiArticleGenerator.js";
export type {
  CategoryDetectionResult,
  ClusterArticleOutline,
  ClusterContext,
  ContentCluster,
  InternalLinkSlotRef,
  KeywordCluster,
  KeywordClusterItem,
} from "./types.js";
