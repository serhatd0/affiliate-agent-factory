import { NextResponse } from "next/server";
import { getConvexServerClient, api } from "@/lib/convexServer";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = getConvexServerClient();
    const job = await client.query(api.jobs.getById, { id });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    const articleJobs = await client.query(api.articleJobs.listByInputJob, {
      inputJobId: id,
    });
    const jobResponse = {
      id: job._id,
      source_url: job.sourceUrl,
      status: job.status,
      created_at: new Date(job.createdAt).toISOString(),
      tenant_id: job.tenantId ?? null,
      site_id: job.siteId ?? null,
    };
    const articleJobsResponse = articleJobs.map((aj: { _id: string; keyword: string; articleIndex: number; status: string; outputPath?: string; createdAt: number }) => ({
      id: aj._id,
      keyword: aj.keyword,
      article_index: aj.articleIndex,
      status: aj.status,
      output_path: aj.outputPath ?? null,
      created_at: new Date(aj.createdAt).toISOString(),
    }));
    return NextResponse.json({ job: jobResponse, articleJobs: articleJobsResponse });
  } catch (err) {
    console.error("[Queue API] Get job error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to get job" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = getConvexServerClient();
    await client.mutation(api.jobs.deleteJob, { id });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Queue API] Delete job error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete job" },
      { status: 500 }
    );
  }
}
