/**
 * Queue job types for affiliate link processing.
 */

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
  result_paths: string | null; // JSON array of output paths
  summary_slug: string | null;
  tenant_id: string | null;
  site_id: string | null;
}

export interface AddJobInput {
  source_url: string;
  tenant_id?: string;
  site_id?: string;
}
