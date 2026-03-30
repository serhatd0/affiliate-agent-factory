import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { getPlanLimits, PLAN_META, PLAN_ORDER, canUpgrade, isUnlimited } from "@config/plans";
import type { PlanId } from "@config/plans";
import { DEFAULT_TENANT_ID } from "@/convex/schema";

/** GET /api/tenant/plan — get current plan info */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const cookieStore = await cookies();
    const tenantId =
      searchParams.get("tenant_id")?.trim() ||
      cookieStore.get("tenant_id")?.value?.trim() ||
      DEFAULT_TENANT_ID;

    const client = getConvexServerClient();
    const plan = await client.query(api.tenants.getPlan, { tenantId });
    const limits = getPlanLimits(plan);
    const meta = PLAN_META[plan as PlanId] ?? PLAN_META.free;
    const usedThisMonth = await client.query(api.billing.getArticlesUsedThisMonth, {
      tenantId,
    });

    return NextResponse.json({
      plan,
      tenant_id: tenantId,
      limits,
      meta,
      usage: {
        articles_used: usedThisMonth,
        articles_limit: limits.articles_per_month < 0 ? null : limits.articles_per_month,
        unlimited: isUnlimited(plan),
      },
      all_plans: PLAN_ORDER.map((id) => ({
        id,
        ...PLAN_META[id],
        limits: getPlanLimits(id),
        is_current: id === plan,
        can_upgrade: canUpgrade(plan, id),
      })),
    });
  } catch (err) {
    console.error("[Tenant Plan API] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to get plan" },
      { status: 500 }
    );
  }
}

/** PUT /api/tenant/plan — change tenant plan */
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const cookieStore = await cookies();
    const tenantId =
      (body.tenant_id as string)?.trim() ||
      cookieStore.get("tenant_id")?.value?.trim() ||
      DEFAULT_TENANT_ID;
    const newPlan = (body.plan as string)?.trim().toLowerCase();

    if (!newPlan || !PLAN_ORDER.includes(newPlan as PlanId)) {
      return NextResponse.json(
        { error: "Invalid plan. Valid plans: " + PLAN_ORDER.join(", ") },
        { status: 400 }
      );
    }

    const client = getConvexServerClient();
    const tenant = await client.query(api.tenants.getBySlug, { slug: tenantId });
    const currentPlan = tenant?.plan ?? "free";

    if (tenant) {
      await client.mutation(api.tenants.updatePlan, {
        tenantId: tenant._id,
        plan: newPlan,
      });
    }

    const limits = getPlanLimits(newPlan);
    const meta = PLAN_META[newPlan as PlanId];

    return NextResponse.json({
      success: true,
      previous_plan: currentPlan,
      new_plan: newPlan,
      limits,
      meta,
    });
  } catch (err) {
    console.error("[Tenant Plan API] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update plan" },
      { status: 500 }
    );
  }
}
