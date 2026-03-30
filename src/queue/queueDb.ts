/**
 * SQLite-backed queue for affiliate link jobs.
 * Shared between Panel API and Worker.
 * Uses central db from src/db for schema and migrations.
 */

import { getDb, uuid, getDbPathExport } from "../db/db.js";
import { DEFAULT_TENANT_ID, DEFAULT_SITE_ID } from "../db/schema.js";
import type { QueueJob, JobStatus } from "./types.js";

function rowToJob(row: Record<string, unknown>): QueueJob {
  return {
    id: row.id as string,
    source_url: row.source_url as string,
    status: row.status as JobStatus,
    created_at: row.created_at as string,
    started_at: (row.started_at as string) || null,
    completed_at: (row.completed_at as string) || null,
    article_count: row.article_count != null ? (row.article_count as number) : null,
    error_message: (row.error_message as string) || null,
    result_paths: (row.result_paths as string) || null,
    summary_slug: (row.summary_slug as string) || null,
    tenant_id: (row.tenant_id as string) || null,
    site_id: (row.site_id as string) || null,
  };
}

export function addJob(
  sourceUrl: string,
  options?: { tenant_id?: string; site_id?: string }
): QueueJob {
  const database = getDb();
  const id = uuid();
  const now = new Date().toISOString();
  const tenantId = options?.tenant_id ?? DEFAULT_TENANT_ID;
  const siteId = options?.site_id ?? DEFAULT_SITE_ID;
  database
    .prepare(
      `INSERT INTO jobs (id, source_url, status, created_at, tenant_id, site_id) VALUES (?, ?, 'pending', ?, ?, ?)`
    )
    .run(id, sourceUrl.trim(), now, tenantId, siteId);
  return getJobById(id)!;
}

export function getQueueDbPath(): string {
  return getDbPathExport();
}

export function getJobById(id: string): QueueJob | null {
  const database = getDb();
  const row = database.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return row ? rowToJob(row) : null;
}

export function getNextPendingJob(): QueueJob | null {
  const database = getDb();
  const row = database
    .prepare(
      "SELECT * FROM jobs WHERE status = 'pending' ORDER BY created_at ASC LIMIT 1"
    )
    .get() as Record<string, unknown> | undefined;
  return row ? rowToJob(row) : null;
}

export function claimJob(id: string): boolean {
  const database = getDb();
  const result = database
    .prepare(
      "UPDATE jobs SET status = 'processing', started_at = ? WHERE id = ? AND status = 'pending'"
    )
    .run(new Date().toISOString(), id);
  return result.changes > 0;
}

export function completeJob(
  id: string,
  articleCount: number,
  resultPaths: string[],
  summarySlug: string
): void {
  const database = getDb();
  database
    .prepare(
      `UPDATE jobs SET
        status = 'completed',
        completed_at = ?,
        article_count = ?,
        result_paths = ?,
        summary_slug = ?,
        error_message = NULL
      WHERE id = ?`
    )
    .run(
      new Date().toISOString(),
      articleCount,
      JSON.stringify(resultPaths),
      summarySlug,
      id
    );
}

export interface ArticleJobRow {
  id: string;
  input_job_id: string;
  keyword: string;
  article_index: number;
  status: string;
  output_path: string | null;
  created_at: string;
  completed_at: string | null;
}

function rowToArticleJob(row: Record<string, unknown>): ArticleJobRow {
  return {
    id: row.id as string,
    input_job_id: row.input_job_id as string,
    keyword: row.keyword as string,
    article_index: (row.article_index as number) ?? 0,
    status: row.status as string,
    output_path: (row.output_path as string) || null,
    created_at: row.created_at as string,
    completed_at: (row.completed_at as string) || null,
  };
}

/** Create article_jobs at start (pending). Returns ids in order. */
export function createArticleJobsPending(inputJobId: string, keywords: string[]): string[] {
  const database = getDb();
  const now = new Date().toISOString();
  const ids: string[] = [];
  const insert = database.prepare(
    `INSERT INTO article_jobs (id, input_job_id, keyword, article_index, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)`
  );
  for (let i = 0; i < keywords.length; i++) {
    const id = uuid();
    insert.run(id, inputJobId, keywords[i], i, now);
    ids.push(id);
  }
  return ids;
}

/** Update article_job with output_path when article completes. */
export function completeArticleJob(articleJobId: string, outputPath: string): void {
  const database = getDb();
  const now = new Date().toISOString();
  database
    .prepare(
      "UPDATE article_jobs SET status = 'completed', output_path = ?, completed_at = ? WHERE id = ?"
    )
    .run(outputPath, now, articleJobId);
}

/** 1 input_job → N article_jobs. Updates existing article_jobs with output paths (backward compat). */
export function addArticleJobs(inputJobId: string, keywords: string[], outputPaths: string[]): void {
  const database = getDb();
  const rows = database
    .prepare("SELECT id FROM article_jobs WHERE input_job_id = ? ORDER BY article_index ASC")
    .all(inputJobId) as Array<{ id: string }>;
  if (rows.length > 0) {
    for (let i = 0; i < Math.min(rows.length, outputPaths.length); i++) {
      completeArticleJob(rows[i].id, outputPaths[i]);
    }
  } else {
    const now = new Date().toISOString();
    const insert = database.prepare(
      `INSERT INTO article_jobs (id, input_job_id, keyword, article_index, status, output_path, created_at, completed_at) VALUES (?, ?, ?, ?, 'completed', ?, ?, ?)`
    );
    for (let i = 0; i < keywords.length; i++) {
      const path = outputPaths[i] ?? null;
      insert.run(uuid(), inputJobId, keywords[i], i, path, now, path ? now : null);
    }
  }
}

export { DEFAULT_TENANT_ID, DEFAULT_SITE_ID };

export function listArticleJobsByInputJob(inputJobId: string): ArticleJobRow[] {
  const database = getDb();
  const rows = database
    .prepare("SELECT * FROM article_jobs WHERE input_job_id = ? ORDER BY article_index ASC")
    .all(inputJobId) as Record<string, unknown>[];
  return rows.map(rowToArticleJob);
}

export function failJob(id: string, errorMessage: string): void {
  const database = getDb();
  database
    .prepare(
      `UPDATE jobs SET
        status = 'failed',
        completed_at = ?,
        error_message = ?
      WHERE id = ?`
    )
    .run(new Date().toISOString(), errorMessage, id);
}

export function listJobs(options?: {
  status?: JobStatus;
  tenant_id?: string;
  site_id?: string;
  limit?: number;
  offset?: number;
}): QueueJob[] {
  const database = getDb();
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (options?.status) {
    conditions.push("status = ?");
    params.push(options.status);
  }
  if (options?.tenant_id) {
    conditions.push("(tenant_id = ? OR tenant_id IS NULL)");
    params.push(options.tenant_id);
  }
  if (options?.site_id) {
    conditions.push("(site_id = ? OR site_id IS NULL)");
    params.push(options.site_id);
  }
  let sql = "SELECT * FROM jobs";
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
  return rows.map(rowToJob);
}

export function resetStaleJobs(): number {
  const database = getDb();
  const result = database
    .prepare(
      "UPDATE jobs SET status = 'pending', started_at = NULL WHERE status = 'processing'"
    )
    .run();
  return result.changes;
}

export function deleteJob(id: string): boolean {
  const database = getDb();
  const result = database.prepare("DELETE FROM jobs WHERE id = ?").run(id);
  return result.changes > 0;
}
