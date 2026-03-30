import { NextResponse } from "next/server";
import { listAllOutputs } from "@/lib/articleSource";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { getPlanLimits, isUnlimited } from "@config/plans";
import { getTenantFromRequest } from "@/lib/tenantFromRequest";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const tenantId = await getTenantFromRequest(request);
    const client = getConvexServerClient();
    const [outputs, jobs, billing, plan, usedThisMonth] = await Promise.all([
      listAllOutputs(tenantId).catch(() => []),
      client.query(api.jobs.list, { limit: 1000, tenantId }),
      client.query(api.billing.getSummary, { tenantId }),
      client.query(api.tenants.getPlan, { tenantId }),
      client.query(api.billing.getArticlesUsedThisMonth, { tenantId }),
    ]);

    const pending = jobs.filter((j: { status: string }) => j.status === "pending").length;
    const processing = jobs.filter((j: { status: string }) => j.status === "processing").length;
    const completed = jobs.filter((j: { status: string }) => j.status === "completed").length;
    const planLimits = getPlanLimits(plan);

    const processingJobs = jobs
      .filter((j: { status: string }) => j.status === "processing")
      .slice(0, 10)
      .map((j: { _id: string; sourceUrl?: string; mode?: string; keyword?: string; status: string; createdAt: number; articleCount?: number; summarySlug?: string }) => ({
        id: j._id,
        source_url: j.sourceUrl ?? null,
        mode: j.mode ?? "cluster",
        keyword: j.keyword ?? null,
        status: j.status,
        created_at: new Date(j.createdAt).toISOString(),
        article_count: j.articleCount ?? null,
        summary_slug: j.summarySlug ?? null,
      }));

    const completedJobs = jobs
      .filter((j: { status: string }) => j.status === "completed")
      .slice(0, 10)
      .map((j: { _id: string; sourceUrl?: string; mode?: string; keyword?: string; status: string; createdAt: number; completedAt?: number; articleCount?: number; summarySlug?: string }) => ({
        id: j._id,
        source_url: j.sourceUrl ?? null,
        mode: j.mode ?? "cluster",
        keyword: j.keyword ?? null,
        status: j.status,
        created_at: new Date(j.createdAt).toISOString(),
        completed_at: j.completedAt ? new Date(j.completedAt).toISOString() : null,
        article_count: j.articleCount ?? null,
        summary_slug: j.summarySlug ?? null,
      }));

    return NextResponse.json({
      articles: outputs.length,
      queue: { pending, processing, completed, total: jobs.length },
      processing_jobs: processingJobs,
      completed_jobs: completedJobs,
      billing: {
        articles_generated: billing.articles,
        api_calls: billing.api_calls,
      },
      plan_usage: {
        plan,
        used_this_month: usedThisMonth,
        limit: planLimits.articles_per_month < 0 ? null : planLimits.articles_per_month,
        unlimited: isUnlimited(plan),
      },
    });
  } catch (err) {
    console.error("[Dashboard Stats] Error:", err);
    return NextResponse.json(
      {
        articles: 0,
        queue: { pending: 0, processing: 0, completed: 0, total: 0 },
        processing_jobs: [],
        completed_jobs: [],
        billing: { articles_generated: 0, api_calls: 0 },
      },
      { status: 200 }
    );
  }
}
