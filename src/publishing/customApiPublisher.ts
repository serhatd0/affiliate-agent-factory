/**
 * Custom API Publisher: generic REST publish with configurable body template.
 */

import type { PublishArticleInput, PublishResult, PublishTarget } from "./types.js";

export async function publishToCustomApi(
  article: PublishArticleInput,
  target: PublishTarget
): Promise<PublishResult> {
  let config: {
    url?: string;
    method?: string;
    headers?: Record<string, string>;
    bodyTemplate?: Record<string, string>;
  } = {};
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

  const template = config.bodyTemplate ?? {
    title: "{{title}}",
    content: "{{content}}",
    excerpt: "{{excerpt}}",
  };

  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(template)) {
    let v = value
      .replace(/\{\{title\}\}/g, article.title)
      .replace(/\{\{slug\}\}/g, article.slug ?? "")
      .replace(/\{\{content\}\}/g, article.content)
      .replace(/\{\{excerpt\}\}/g, article.excerpt ?? "")
      .replace(/\{\{metaDescription\}\}/g, article.metaDescription ?? "")
      .replace(/\{\{featuredImageUrl\}\}/g, article.featuredImageUrl ?? "")
      .replace(/\{\{postStatus\}\}/g, article.postStatus ?? "draft");
    if (v !== value || !value.includes("{{")) {
      body[key] = v;
    }
  }

  if (Object.keys(body).length === 0) {
    body.title = article.title;
    body.content = article.content;
    body.excerpt = article.excerpt;
  }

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
        error: `Custom API ${res.status}: ${errText}`,
      };
    }

    let postUrl: string | undefined;
    try {
      const data = (await res.json()) as Record<string, unknown>;
      postUrl = (data.url ?? data.link ?? data.permalink) as string | undefined;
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
