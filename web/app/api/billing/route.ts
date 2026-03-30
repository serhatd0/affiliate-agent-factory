import { NextResponse } from "next/server";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { getPlanLimits, isUnlimited } from "@config/plans";
import { DEFAULT_TENANT_ID } from "@/convex/schema";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    const tenantId =
      searchParams.get("tenant_id")?.trim() ||
      cookieStore.get("tenant_id")?.value?.trim() ||
      DEFAULT_TENANT_ID;
    const limit = parseInt(searchParams.get("limit") ?? "50", 10);
    const offset = parseInt(searchParams.get("offset") ?? "0", 10);

    const client = getConvexServerClient();
    const tenant = await client.query(api.tenants.getBySlug, { slug: tenantId });
    const tenantIdConvex = tenant?._id;

    const [summary, events, plan, usedThisMonth, invoices] = await Promise.all([
      client.query(api.billing.getSummary, { tenantId }),
      client.query(api.billing.listEvents, { tenantId, limit, offset }),
      client.query(api.tenants.getPlan, { tenantId }),
      client.query(api.billing.getArticlesUsedThisMonth, { tenantId }),
      tenantIdConvex
        ? client.query(api.invoices.listByTenant, { tenantId: tenantIdConvex })
        : Promise.resolve([]),
    ]);
    const planLimits = getPlanLimits(plan);
    const articleLimit = planLimits.articles_per_month;

    return NextResponse.json({
      summary: {
        articles_generated: summary.articles,
        api_calls: summary.api_calls,
      },
      plan_usage: {
        plan,
        used_this_month: usedThisMonth,
        limit: articleLimit < 0 ? null : articleLimit,
        unlimited: isUnlimited(plan),
      },
      events: events.map((e: { _id: string; eventType: string; quantity: number; createdAt: number }) => ({
        id: e._id,
        event_type: e.eventType,
        quantity: e.quantity,
        created_at: new Date(e.createdAt).toISOString(),
      })),
      invoices: (invoices as { _id: string; amount: number; status: string; createdAt: number; stripeInvoiceId?: string }[]).map((inv) => ({
        id: inv._id,
        amount: inv.amount,
        status: inv.status,
        created_at: new Date(inv.createdAt).toISOString(),
        stripe_invoice_id: inv.stripeInvoiceId,
      })),
    });
  } catch (err) {
    console.error("[Billing API] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch billing" },
      { status: 500 }
    );
  }
}
