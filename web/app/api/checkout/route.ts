import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { PLAN_META } from "@config/plans";
import type { PlanId } from "@config/plans";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", {
  apiVersion: "2023-10-16",
});

function getPlanPriceCents(planId: string): number {
  const meta = PLAN_META[planId as PlanId] ?? PLAN_META.starter;
  if (meta.price <= 0) return 2900;
  return Math.round(meta.price * 100);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const plan = (body.plan as string)?.trim().toLowerCase() || "starter";
    const tenantId = (body.tenant_id as string)?.trim() || "default";
    const successUrl = body.success_url ?? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/dashboard/billing?success=1`;
    const cancelUrl = body.cancel_url ?? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/pricing`;

    const meta = PLAN_META[plan as PlanId] ?? PLAN_META.starter;
    if (meta.price <= 0) {
      return NextResponse.json({ error: "Ücretsiz plan için ödeme gerekmez" }, { status: 400 });
    }

    const tenant = await getConvexServerClient().query(api.tenants.getBySlug, {
      slug: tenantId,
    });
    if (!tenant) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    const unitAmount = getPlanPriceCents(plan);

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `Affiliate AI - ${meta.name}`,
              description: meta.description,
            },
            unit_amount: unitAmount,
            recurring: { interval: "month" },
          },
          quantity: 1,
        },
      ],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: { tenant_id: tenantId, plan },
      subscription_data: { metadata: { tenant_id: tenantId, plan } },
    });

    return NextResponse.json({
      url: session.url,
      sessionId: session.id,
    });
  } catch (err) {
    console.error("[Checkout] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Checkout failed" },
      { status: 500 }
    );
  }
}
