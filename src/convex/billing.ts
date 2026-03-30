/**
 * Convex-backed billing. Replaces billingRepository when CONVEX_URL is set.
 */

import { getConvexClient } from "./client.js";
import { api } from "./api.js";

export async function insertBillingEvent(
  tenantId: string,
  eventType: "article_generated" | "api_call",
  quantity = 1
): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.billing.insertEvent, {
    tenantId,
    eventType,
    quantity,
  });
}

export async function getArticlesUsedThisMonth(tenantId: string): Promise<number> {
  const client = getConvexClient();
  return await client.query(api.billing.getArticlesUsedThisMonth, { tenantId });
}
