/**
 * Convex-backed articles. Replaces articleRepository when CONVEX_URL is set.
 */

import { getConvexClient } from "./client.js";
import { api } from "./api.js";

export async function insertArticle(input: {
  article_job_id: string;
  tenant_id: string;
  site_id: string;
  title: string;
  slug: string;
  html: string;
  meta: string;
  status?: "draft" | "published" | "archived";
}): Promise<string> {
  const client = getConvexClient();
  const id = await client.mutation(api.articles.insert, {
    articleJobId: input.article_job_id,
    tenantId: input.tenant_id,
    siteId: input.site_id,
    title: input.title,
    slug: input.slug,
    html: input.html,
    meta: input.meta,
    status: input.status,
  });
  return id;
}
