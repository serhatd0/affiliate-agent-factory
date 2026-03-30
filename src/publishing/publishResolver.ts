/**
 * Publish resolver: resolve provider by target type and publish.
 */

import { publishToWordPress } from "./wordpressPublisher.js";
import { publishToWebhook } from "./webhookPublisher.js";
import { publishToCustomApi } from "./customApiPublisher.js";
import type { PublishArticleInput, PublishResult, PublishTarget } from "./types.js";

export async function publishWithTarget(
  article: PublishArticleInput,
  target: PublishTarget
): Promise<PublishResult> {
  switch (target.type) {
    case "wordpress": {
      const config = target.config ? (JSON.parse(target.config) as { url?: string; user?: string; appPassword?: string }) : {};
      let url = config.url ?? target.endpoint ?? "";
      if (url.endsWith("/wp-json") || url.endsWith("/wp-json/")) {
        url = url.replace(/\/wp-json\/?$/, "");
      }
      const wpConfig = {
        url,
        user: config.user ?? "",
        appPassword: config.appPassword ?? "",
      };
      return publishToWordPress(
        {
          title: article.title,
          slug: article.slug,
          excerpt: article.excerpt,
          content: article.content,
          featuredImageUrl: article.featuredImageUrl,
          metaDescription: article.metaDescription,
          postStatus: article.postStatus ?? "draft",
        },
        wpConfig
      );
    }
    case "webhook":
      return publishToWebhook(article, target);
    case "custom_api":
      return publishToCustomApi(article, target);
    default:
      return {
        success: false,
        error: `Unknown publish target type: ${(target as PublishTarget).type}`,
      };
  }
}
