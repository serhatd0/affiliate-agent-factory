import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getConvexServerClient, api } from "@/lib/convexServer";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", {
  apiVersion: "2023-10-16",
});

export async function POST(request: Request) {
  const body = await request.text();
  const sig = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret || !sig) {
    return NextResponse.json({ error: "Missing webhook secret" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Webhook signature verification failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const client = getConvexServerClient();

  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const tenantId = sub.metadata?.tenant_id;
      if (!tenantId) break;
      const tenant = await client.query(api.tenants.getBySlug, { slug: tenantId });
      if (tenant) {
        await client.mutation(api.subscriptions.upsert, {
          tenantId: tenant._id,
          stripeCustomerId: sub.customer as string,
          stripeSubscriptionId: sub.id,
          plan: sub.metadata?.plan ?? "starter",
          status: sub.status,
          currentPeriodEnd: sub.current_period_end ? sub.current_period_end * 1000 : undefined,
        });
        await client.mutation(api.tenants.updatePlan, {
          tenantId: tenant._id,
          plan: sub.metadata?.plan ?? "starter",
        });
      }
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const tenantId = sub.metadata?.tenant_id;
      if (!tenantId) break;
      const tenant = await client.query(api.tenants.getBySlug, { slug: tenantId });
      if (tenant) {
        await client.mutation(api.tenants.updatePlan, {
          tenantId: tenant._id,
          plan: "free",
        });
      }
      break;
    }
    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      const subId = invoice.subscription as string;
      if (!subId) break;
      const sub = await stripe.subscriptions.retrieve(subId);
      const tenantId = sub.metadata?.tenant_id;
      if (!tenantId) break;
      const tenant = await client.query(api.tenants.getBySlug, { slug: tenantId });
      if (tenant) {
        await client.mutation(api.invoices.insert, {
          tenantId: tenant._id,
          stripeInvoiceId: invoice.id,
          amount: (invoice.amount_paid ?? 0) / 100,
          status: "paid",
        });
      }
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
