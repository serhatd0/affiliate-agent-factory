/**
 * Queue DB client for Panel API. Uses same SQLite file as worker.
 * DB path: affiliate-agent-factory/data/queue.db
 * Uses central db from src/db for schema and migrations.
 */

import { getDb, uuid } from "@db/db";
import { DEFAULT_TENANT_ID, DEFAULT_SITE_ID } from "@db/schema";

export type JobStatus = "pending" | "processing" | "completed" | "failed";

export interface QueueJob {
  id: string;
  source_url: string;
  status: JobStatus;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  article_count: number | null;
  error_message: string | null;
  result_paths: string | null;
  summary_slug: string | null;
  tenant_id: string | null;
  site_id: string | null;
}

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

export function getJobById(id: string): QueueJob | null {
  const database = getDb();
  const row = database.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? rowToJob(row) : null;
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

export function deleteJob(id: string): boolean {
  const database = getDb();
  database.prepare("DELETE FROM article_jobs WHERE input_job_id = ?").run(id);
  const result = database.prepare("DELETE FROM jobs WHERE id = ?").run(id);
  return result.changes > 0;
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

export function listArticleJobsByInputJob(inputJobId: string): ArticleJobRow[] {
  const database = getDb();
  const rows = database
    .prepare("SELECT * FROM article_jobs WHERE input_job_id = ? ORDER BY article_index ASC")
    .all(inputJobId) as Record<string, unknown>[];
  return rows.map(rowToArticleJob);
}
