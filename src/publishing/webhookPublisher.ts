/**
 * Webhook Publisher: POST article to a webhook URL.
 */

import type { PublishArticleInput, PublishResult, PublishTarget } from "./types.js";

export async function publishToWebhook(
  article: PublishArticleInput,
  target: PublishTarget
): Promise<PublishResult> {
  let config: { url?: string; method?: string; headers?: Record<string, string> } = {};
  if (target.config) {
    try {
      config = JSON.parse(target.config) as typeof config;
    } catch {
      config = {};
    }
  }
  const url = config.url ?? target.endpoint;
  const method = (config.method ?? "POST").toUpperCase();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...config.headers,
  };

  const body = {
    title: article.title,
    slug: article.slug,
    excerpt: article.excerpt,
    content: article.content,
    featuredImageUrl: article.featuredImageUrl,
    metaDescription: article.metaDescription,
    postStatus: article.postStatus,
  };

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        success: false,
        error: `Webhook ${res.status}: ${errText}`,
      };
    }

    let postUrl: string | undefined;
    try {
      const data = (await res.json()) as { url?: string; link?: string };
      postUrl = data.url ?? data.link;
    } catch {
      postUrl = url;
    }

    return {
      success: true,
      postUrl,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
