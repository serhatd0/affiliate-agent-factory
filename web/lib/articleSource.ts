/**
 * Article source: read from Convex DB or file.
 */

import fs from "fs/promises";
import path from "path";
import { outputsDir } from "./paths";

async function listArticlesFromConvex(tenantId?: string) {
  const { getConvexServerClient, api } = await import("./convexServer");
  const client = getConvexServerClient();
  const articles = await client.query(api.articles.list, { tenantId, limit: 500 });
  return articles.map((a: { slug: string; title: string; meta?: string; publishedAt?: number; createdAt: number }) => ({
    slug: a.slug,
    title: a.title,
    meta: a.meta,
    published_at: a.publishedAt,
    created_at: new Date(a.createdAt).toISOString(),
  }));
}

async function getArticleBySlugFromConvex(slug: string, tenantId?: string) {
  const { getConvexServerClient, api } = await import("./convexServer");
  const client = getConvexServerClient();
  return await client.query(api.articles.getBySlug, { slug, tenantId });
}

async function updateArticleFromConvex(
  slug: string,
  updates: { title?: string; html?: string; meta?: string; status?: string },
  tenantId?: string
) {
  const { getConvexServerClient, api } = await import("./convexServer");
  const client = getConvexServerClient();
  return await client.mutation(api.articles.update, {
    slug,
    tenantId,
    ...updates,
  });
}

export interface ArticleSummary {
  slug: string;
  keyword?: string;
  title: string;
  excerpt?: string;
  metaDescription?: string;
  publish_ready?: boolean;
  publishedAt?: string | number | null;
  mtime?: number;
  source: "db" | "file";
}

export async function listAllOutputs(tenantId?: string): Promise<ArticleSummary[]> {
  const articles = await listArticlesFromConvex(tenantId);
  const fromDb = articles.map((a: { slug: string; title: string; meta?: string; published_at?: string | number; created_at?: string }) => {
    const meta = a.meta ? (JSON.parse(a.meta) as Record<string, unknown>) : {};
    const keyword = meta.keyword as string | undefined;
    return {
      slug: a.slug,
      keyword,
      title: a.title,
      excerpt: "",
      metaDescription: "",
      publish_ready: false,
      publishedAt: a.published_at,
      mtime: a.created_at ? new Date(a.created_at).getTime() : Date.now(),
      source: "db" as const,
    };
  });

  let fromFiles: ArticleSummary[] = [];
  try {
    await fs.access(outputsDir);
    const files = await fs.readdir(outputsDir);
    const jsonFiles = files.filter((f) => f.endsWith(".json") && !f.startsWith("."));
    const dbSlugs = new Set(fromDb.map((o) => o.slug));
    const fileOutputs = await Promise.all(
      jsonFiles.map(async (file): Promise<ArticleSummary | null> => {
        const slug = file.replace(".json", "");
        if (dbSlugs.has(slug)) return null;
        const filePath = path.join(outputsDir, file);
        const [content, stat] = await Promise.all([
          fs.readFile(filePath, "utf-8"),
          fs.stat(filePath),
        ]);
        try {
          const data = JSON.parse(content) as Record<string, unknown>;
          const fileTenantId = data.tenant_id as string | undefined;
          if (tenantId) {
            const effectiveFileTenant = fileTenantId ?? "default";
            if (effectiveFileTenant !== tenantId) return null;
          }
          const publisher = data.publisher_output as Record<string, unknown> | undefined;
          const writer = data.writer_output as Record<string, unknown> | undefined;
          return {
            slug,
            keyword: data.keyword as string | undefined,
            title: (publisher?.title as string) ?? (writer?.slug as string) ?? slug,
            excerpt: (publisher?.excerpt as string) ?? "",
            metaDescription: (publisher?.metaDescription as string) ?? "",
            publish_ready: (publisher?.publish_ready as boolean) ?? false,
            publishedAt: (publisher?.publishedAt as string | number | null | undefined) ?? null,
            mtime: stat.mtimeMs,
            source: "file" as const,
          };
        } catch {
          return null;
        }
      })
    );
    fromFiles = fileOutputs.filter((o): o is ArticleSummary => o !== null);
  } catch {
    // outputs dir may not exist
  }

  const merged = [...fromDb, ...fromFiles];
  merged.sort((a, b) => (b.mtime ?? 0) - (a.mtime ?? 0));
  return merged;
}

export async function getArticleBySlugOrFile(
  slug: string,
  tenantId?: string
): Promise<Record<string, unknown> | null> {
  const fromDb = await getArticleBySlugFromConvex(slug, tenantId);
  if (fromDb) {
    const meta = fromDb.meta ? (JSON.parse(fromDb.meta) as Record<string, unknown>) : {};
    const seo = (meta.seo_output as Record<string, unknown>) ?? {};
    const writer = (meta.writer_output as Record<string, unknown>) ?? {};
    const pub = (meta.publisher_output as Record<string, unknown>) ?? {};
    return {
      ...meta,
      seo_output: { ...seo, title: fromDb.title, slug: fromDb.slug },
      writer_output: { ...writer, content: (fromDb as { html?: string }).html ?? "" },
      publisher_output: {
        ...pub,
        title: fromDb.title,
        html: (fromDb as { html?: string }).html ?? "",
        finalContent: (fromDb as { html?: string }).html ?? "",
      },
    };
  }
  const safeSlug = slug.replace(/[^a-z0-9-]/gi, "").toLowerCase();
  const filePath = path.join(outputsDir, `${safeSlug}.json`);
  try {
    const content = await fs.readFile(filePath, "utf-8");
    const data = JSON.parse(content) as Record<string, unknown>;
    if (tenantId) {
      const fileTenantId = (data.tenant_id as string | undefined) ?? "default";
      if (fileTenantId !== tenantId) return null;
    }
    return data;
  } catch {
    return null;
  }
}

export async function updateArticleBySlug(
  slug: string,
  updates: { title?: string; content?: string; metaDescription?: string; excerpt?: string },
  tenantId?: string
): Promise<{ ok: boolean; slug: string }> {
  const fromDb = await getArticleBySlugFromConvex(slug, tenantId);
  if (fromDb) {
    const meta = fromDb.meta ? (JSON.parse(fromDb.meta) as Record<string, unknown>) : {};
    if (updates.title) {
      const seo = (meta.seo_output as Record<string, unknown>) ?? {};
      meta.seo_output = { ...seo, title: updates.title };
      const pub = (meta.publisher_output as Record<string, unknown>) ?? {};
      meta.publisher_output = { ...pub, title: updates.title };
    }
    if (updates.content) {
      const writer = (meta.writer_output as Record<string, unknown>) ?? {};
      meta.writer_output = { ...writer, content: updates.content };
      const pub = (meta.publisher_output as Record<string, unknown>) ?? {};
      meta.publisher_output = {
        ...pub,
        html: updates.content,
        finalContent: updates.content,
      };
    }
    if (updates.metaDescription) {
      const seo = (meta.seo_output as Record<string, unknown>) ?? {};
      meta.seo_output = { ...seo, metaDescription: updates.metaDescription };
    }
    if (updates.excerpt) {
      const pub = (meta.publisher_output as Record<string, unknown>) ?? {};
      meta.publisher_output = { ...pub, excerpt: updates.excerpt };
    }
    const updatePayload: { title?: string; html?: string; meta?: string } = {
      meta: JSON.stringify(meta),
    };
    if (updates.title !== undefined) updatePayload.title = updates.title;
    if (updates.content !== undefined) updatePayload.html = updates.content;
    const didUpdate = await updateArticleFromConvex(slug, updatePayload, tenantId);
    return { ok: didUpdate, slug: fromDb.slug };
  }
  return { ok: false, slug };
}
