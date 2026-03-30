/**
 * Cluster layer types.
 */

import type { NormalizedProduct, SourceInfo } from "../source/types.js";

export interface CategoryDetectionResult {
  primaryCategory: string;
  secondaryCategories: string[];
}

export interface KeywordClusterItem {
  keyword: string;
  intent: string;
  priority?: number;
}

export interface KeywordCluster {
  keywords: KeywordClusterItem[];
}

export interface InternalLinkSlotRef {
  type: "related-buying-guide" | "category-comparison" | "alternative-products" | "faq-supporting-article";
  slotId: string;
  placeholder: string;
  targetKeyword?: string;
  targetSlug?: string;
}

export interface ClusterArticleOutline {
  keyword: string;
  suggestedTitle: string;
  sections: Array<{ heading: string; productNames?: string[] }>;
  internalLinkSlots: InternalLinkSlotRef[];
}

export interface ContentCluster {
  articles: ClusterArticleOutline[];
  clusterMap: Record<string, string>;
}

export interface ClusterContext {
  articleSlugs: string[];
  currentKeyword: string;
  clusterMap: Record<string, string>;
}
