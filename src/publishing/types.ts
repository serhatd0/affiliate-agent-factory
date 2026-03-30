/**
 * Publish provider types for multi-target publishing.
 */

export interface PublishArticleInput {
  title: string;
  slug?: string;
  excerpt?: string;
  content: string;
  featuredImageUrl?: string;
  metaDescription?: string;
  postStatus?: "draft" | "publish";
}

export interface PublishResult {
  success: boolean;
  postId?: string | number;
  postUrl?: string;
  error?: string;
}

export interface PublishTarget {
  id: string;
  site_id: string;
  type: "wordpress" | "webhook" | "custom_api";
  endpoint: string;
  config: string | null;
}

export interface PublishProvider {
  type: "wordpress" | "webhook" | "custom_api";
  publish(article: PublishArticleInput, target: PublishTarget): Promise<PublishResult>;
}
