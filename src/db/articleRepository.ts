/**
 * Article repository: persist articles to DB.
 */

import { getDb, uuid } from "./db.js";

export interface ArticleInsert {
  article_job_id: string;
  tenant_id: string;
  site_id: string;
  title: string;
  slug: string;
  html: string;
  meta: string;
  status?: "draft" | "published" | "archived";
}

export function insertArticle(input: ArticleInsert): string {
  const database = getDb();
  const id = uuid();
  const now = new Date().toISOString();
  database
    .prepare(
      `INSERT INTO articles (id, article_job_id, tenant_id, site_id, title, slug, html, meta, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      input.article_job_id,
      input.tenant_id,
      input.site_id,
      input.title,
      input.slug,
      input.html,
      input.meta,
      input.status ?? "draft",
      now,
      now
    );
  return id;
}

export interface ArticleRow {
  id: string;
  article_job_id: string;
  tenant_id: string;
  site_id: string;
  title: string;
  slug: string;
  html: string;
  meta: string | null;
  status: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export function getArticleBySlug(slug: string, tenantId?: string): ArticleRow | null {
  const database = getDb();
  let sql = "SELECT * FROM articles WHERE slug = ?";
  const params: unknown[] = [slug];
  if (tenantId) {
    sql += " AND tenant_id = ?";
    params.push(tenantId);
  }
  const row = database.prepare(sql).get(...params) as Record<string, unknown> | undefined;
  return row ? rowToArticle(row) : null;
}

export function listArticles(options?: {
  tenant_id?: string;
  site_id?: string;
  status?: string;
  limit?: number;
  offset?: number;
}): ArticleRow[] {
  const database = getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (options?.tenant_id) {
    conditions.push("tenant_id = ?");
    params.push(options.tenant_id);
  }
  if (options?.site_id) {
    conditions.push("site_id = ?");
    params.push(options.site_id);
  }
  if (options?.status) {
    conditions.push("status = ?");
    params.push(options.status);
  }
  let sql = "SELECT * FROM articles";
  if (conditions.length > 0) {
    sql += " WHERE " + conditions.join(" AND ");
  }
  sql += " ORDER BY created_at DESC";
  if (options?.limit) {
    sql += " LIMIT ?";
    params.push(options.limit);
  }
  if (options?.offset) {
    sql += " OFFSET ?";
    params.push(options.offset);
  }
  const rows = database.prepare(sql).all(...params) as Record<string, unknown>[];
  return rows.map(rowToArticle);
}

export function updateArticle(
  slug: string,
  updates: { title?: string; html?: string; meta?: string; status?: string },
  tenantId?: string
): boolean {
  const database = getDb();
  const setClauses: string[] = [];
  const params: unknown[] = [];
  if (updates.title !== undefined) {
    setClauses.push("title = ?");
    params.push(updates.title);
  }
  if (updates.html !== undefined) {
    setClauses.push("html = ?");
    params.push(updates.html);
  }
  if (updates.meta !== undefined) {
    setClauses.push("meta = ?");
    params.push(updates.meta);
  }
  if (updates.status !== undefined) {
    setClauses.push("status = ?");
    params.push(updates.status);
    if (updates.status === "published") {
      setClauses.push("published_at = ?");
      params.push(new Date().toISOString());
    }
  }
  if (setClauses.length === 0) return false;
  setClauses.push("updated_at = ?");
  params.push(new Date().toISOString());
  let sql = `UPDATE articles SET ${setClauses.join(", ")} WHERE slug = ?`;
  params.push(slug);
  if (tenantId) {
    sql += " AND tenant_id = ?";
    params.push(tenantId);
  }
  const result = database.prepare(sql).run(...params);
  return result.changes > 0;
}

function rowToArticle(row: Record<string, unknown>): ArticleRow {
  return {
    id: row.id as string,
    article_job_id: row.article_job_id as string,
    tenant_id: row.tenant_id as string,
    site_id: row.site_id as string,
    title: row.title as string,
    slug: row.slug as string,
    html: row.html as string,
    meta: (row.meta as string) || null,
    status: row.status as string,
    published_at: (row.published_at as string) || null,
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
  };
}
