/**
 * Convex-backed queue. Replaces SQLite queueDb for job operations.
 * Used by worker and runCluster when CONVEX_URL is set.
 */

import { getConvexClient } from "./client.js";
import { DEFAULT_TENANT_ID, DEFAULT_SITE_ID } from "../db/schema.js";
import { api } from "./api.js";

export type JobStatus = "pending" | "processing" | "completed" | "failed" | "dead";

export interface QueueJob {
  id: string;
  source_url: string;
  mode?: string;
  keyword?: string;
  affiliate_links?: string;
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

function convexJobToQueueJob(job: {
  _id: string;
  sourceUrl?: string;
  mode?: string;
  keyword?: string;
  affiliateLinks?: string;
  status: string;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  articleCount?: number;
  errorMessage?: string;
  resultPaths?: string;
  summarySlug?: string;
  tenantId?: string;
  siteId?: string;
}): QueueJob {
  return {
    id: job._id,
    source_url: job.sourceUrl ?? "",
    mode: job.mode ?? "cluster",
    keyword: job.keyword ?? undefined,
    affiliate_links: job.affiliateLinks ?? undefined,
    status: job.status as JobStatus,
    created_at: new Date(job.createdAt).toISOString(),
    started_at: job.startedAt ? new Date(job.startedAt).toISOString() : null,
    completed_at: job.completedAt ? new Date(job.completedAt).toISOString() : null,
    article_count: job.articleCount ?? null,
    error_message: job.errorMessage ?? null,
    result_paths: job.resultPaths ?? null,
    summary_slug: job.summarySlug ?? null,
    tenant_id: job.tenantId ?? null,
    site_id: job.siteId ?? null,
  };
}

export async function addJob(
  sourceUrl: string,
  options?: { tenant_id?: string; site_id?: string }
): Promise<QueueJob> {
  const client = getConvexClient();
  const result = await client.mutation(api.jobs.add, {
    sourceUrl,
    mode: "cluster",
    tenantId: options?.tenant_id ?? DEFAULT_TENANT_ID,
    siteId: options?.site_id ?? DEFAULT_SITE_ID,
  });
  const id = typeof result === "object" && result && "id" in result ? result.id : result;
  const job = await client.query(api.jobs.getById, { id });
  if (!job) throw new Error("Failed to create job");
  return convexJobToQueueJob({ ...job, _id: id });
}

export async function addSingleArticleJob(
  keyword: string,
  affiliateLinks: Record<string, string>,
  options?: { tenant_id?: string; site_id?: string }
): Promise<QueueJob> {
  const client = getConvexClient();
  const result = await client.mutation(api.jobs.add, {
    mode: "single",
    keyword,
    affiliateLinks: JSON.stringify(affiliateLinks),
    tenantId: options?.tenant_id ?? DEFAULT_TENANT_ID,
    siteId: options?.site_id ?? DEFAULT_SITE_ID,
  });
  const id = typeof result === "object" && result && "id" in result ? result.id : result;
  const job = await client.query(api.jobs.getById, { id });
  if (!job) throw new Error("Failed to create job");
  return convexJobToQueueJob({ ...job, _id: id });
}

export async function getJobById(id: string): Promise<QueueJob | null> {
  const client = getConvexClient();
  const job = await client.query(api.jobs.getById, { id });
  if (!job) return null;
  return convexJobToQueueJob({ ...job, _id: id });
}

export async function getNextPendingJob(): Promise<QueueJob | null> {
  const client = getConvexClient();
  const job = await client.query(api.jobs.getNextPending, {});
  if (!job) return null;
  return convexJobToQueueJob({ ...job, _id: job._id });
}

export async function claimJob(id: string): Promise<boolean> {
  const client = getConvexClient();
  return await client.mutation(api.jobs.claim, { id });
}

export async function completeJob(
  id: string,
  articleCount: number,
  resultPaths: string[],
  summarySlug: string
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.jobs.complete, {
    id,
    articleCount,
    resultPaths,
    summarySlug,
  });
}

export async function failJob(id: string, errorMessage: string): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.jobs.fail, { id, errorMessage });
}

export async function resetStaleJobs(): Promise<number> {
  const client = getConvexClient();
  return await client.mutation(api.jobs.resetStale, {});
}

export async function deleteJob(id: string): Promise<boolean> {
  const client = getConvexClient();
  return await client.mutation(api.jobs.deleteJob, { id });
}

export async function listJobs(options?: {
  status?: JobStatus;
  tenant_id?: string;
  site_id?: string;
  limit?: number;
  offset?: number;
}): Promise<QueueJob[]> {
  const client = getConvexClient();
  const jobs = await client.query(api.jobs.list, {
    status: options?.status,
    tenantId: options?.tenant_id,
    siteId: options?.site_id,
    limit: options?.limit,
    offset: options?.offset,
  });
  return jobs.map((j: { _id: string }) =>
    convexJobToQueueJob({ ...j, _id: j._id })
  );
}

export async function listArticleJobsByInputJob(
  inputJobId: string
): Promise<Array<{
  id: string;
  input_job_id: string;
  keyword: string;
  article_index: number;
  status: string;
  output_path: string | null;
  created_at: string;
  completed_at: string | null;
}>> {
  const client = getConvexClient();
  const jobs = await client.query(api.articleJobs.listByInputJob, {
    inputJobId,
  });
  return jobs.map((j: { _id: string; createdAt: number; completedAt?: number }) => ({
    id: j._id,
    input_job_id: inputJobId,
    keyword: j.keyword,
    article_index: j.articleIndex,
    status: j.status,
    output_path: j.outputPath ?? null,
    created_at: new Date(j.createdAt).toISOString(),
    completed_at: j.completedAt ? new Date(j.completedAt).toISOString() : null,
  }));
}

export async function createArticleJobsPending(
  inputJobId: string,
  keywords: string[]
): Promise<string[]> {
  const client = getConvexClient();
  return await client.mutation(api.articleJobs.createPending, {
    inputJobId,
    keywords,
  });
}

export async function completeArticleJob(
  articleJobId: string,
  outputPath: string
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.articleJobs.complete, {
    id: articleJobId,
    outputPath,
  });
}

export async function addArticleJobs(
  inputJobId: string,
  keywords: string[],
  outputPaths: string[]
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.articleJobs.addWithOutputs, {
    inputJobId,
    keywords,
    outputPaths,
  });
}
