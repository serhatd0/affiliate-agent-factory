import { NextResponse } from "next/server";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { getTenantFromRequest } from "@/lib/tenantFromRequest";

const CLUSTER_ESTIMATE_ARTICLES = 50;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const mode = body?.mode?.trim() || "cluster";
    const tenantId = body?.tenant_id?.trim() || (await getTenantFromRequest(request));
    const client = getConvexServerClient();
    const used = await client.query(api.billing.getArticlesUsedThisMonth, { tenantId });
    const plan = await client.query(api.tenants.getPlan, { tenantId });
    const limit = plan === "enterprise" ? -1 : plan === "business" ? 500 : plan === "pro" ? 200 : plan === "starter" ? 50 : 5;
    const estimateArticles = mode === "single" ? 1 : CLUSTER_ESTIMATE_ARTICLES;

    if (limit >= 0 && used + estimateArticles > limit) {
      return NextResponse.json(
        {
          error: "plan_limit_exceeded",
          message: `Plan limiti aşıldı. Bu ay ${used}/${limit} makale kullanıldı.`,
          used,
          limit,
          plan,
        },
        { status: 403 }
      );
    }

    let result: { id: string };
    if (mode === "single") {
      const keyword = body?.keyword?.trim();
      const affiliate_links = body?.affiliate_links && typeof body.affiliate_links === "object"
        ? body.affiliate_links
        : {};
      if (!keyword) {
        return NextResponse.json({ error: "keyword is required for single-article mode" }, { status: 400 });
      }
      result = await client.mutation(api.jobs.add, {
        mode: "single",
        keyword,
        affiliateLinks: JSON.stringify(affiliate_links),
        tenantId,
        siteId: body?.site_id?.trim() || undefined,
      }) as { id: string };
    } else {
      const sourceUrl = body?.source_url?.trim();
      if (!sourceUrl) {
        return NextResponse.json({ error: "source_url is required for cluster mode" }, { status: 400 });
      }
      result = await client.mutation(api.jobs.add, {
        sourceUrl,
        mode: "cluster",
        tenantId,
        siteId: body?.site_id?.trim() || undefined,
      }) as { id: string };
    }

    const id = typeof result === "object" && result && "id" in result ? result.id : result;
    const job = await client.query(api.jobs.getById, { id });
    const jobResponse = job
      ? {
          id: job._id,
          source_url: job.sourceUrl ?? null,
          mode: job.mode ?? "cluster",
          keyword: job.keyword ?? null,
          status: job.status,
          created_at: new Date(job.createdAt).toISOString(),
          tenant_id: job.tenantId ?? null,
          site_id: job.siteId ?? null,
        }
      : null;
    return NextResponse.json({ success: true, job: jobResponse });
  } catch (err) {
    console.error("[Queue API] Add job error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add job" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as
      | "pending"
      | "processing"
      | "completed"
      | "failed"
      | null;
    const tenantId = searchParams.get("tenant_id")?.trim();
    const siteId = searchParams.get("site_id")?.trim();
    const limit = parseInt(searchParams.get("limit") ?? "50", 10);
    const offset = parseInt(searchParams.get("offset") ?? "0", 10);

    const client = getConvexServerClient();
    const jobs = await client.query(api.jobs.list, {
      status: status ?? undefined,
      tenantId: tenantId || undefined,
      siteId: siteId || undefined,
      limit,
      offset,
    });
    const jobResponse = jobs.map((j: { _id: string; sourceUrl?: string; mode?: string; keyword?: string; status: string; createdAt: number; tenantId?: string; siteId?: string }) => ({
      id: j._id,
      source_url: j.sourceUrl ?? null,
      mode: j.mode ?? "cluster",
      keyword: j.keyword ?? null,
      status: j.status,
      created_at: new Date(j.createdAt).toISOString(),
      tenant_id: j.tenantId ?? null,
      site_id: j.siteId ?? null,
    }));
    return NextResponse.json({ jobs: jobResponse });
  } catch (err) {
    console.error("[Queue API] List jobs error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list jobs" },
      { status: 500 }
    );
  }
}
