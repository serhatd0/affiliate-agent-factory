/**
 * Article source using Convex. Used when NEXT_PUBLIC_CONVEX_URL is set.
 */

import { getConvexServerClient, api } from "./convexServer";
import fs from "fs/promises";
import path from "path";
import { outputsDir } from "./paths";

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
  const client = getConvexServerClient();
  const articles = await client.query(api.articles.list, {
    tenantId,
    limit: 500,
  });
  const fromDb: ArticleSummary[] = articles.map((a: { slug: string; title: string; meta?: string; publishedAt?: number; createdAt: number }) => {
    const meta = a.meta ? (JSON.parse(a.meta) as Record<string, unknown>) : {};
    const keyword = meta.keyword as string | undefined;
    return {
      slug: a.slug,
      keyword,
      title: a.title,
      excerpt: "",
      metaDescription: "",
      publish_ready: false,
      publishedAt: a.publishedAt ? new Date(a.publishedAt).toISOString() : null,
      mtime: a.createdAt,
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
