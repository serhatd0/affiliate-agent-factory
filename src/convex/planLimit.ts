/**
 * Convex-backed plan limits. Replaces planLimit when CONVEX_URL is set.
 */

import { getConvexClient } from "./client.js";
import { api } from "./api.js";
import { getPlanLimits, isUnlimited } from "../config/plans.js";
import { getArticlesUsedThisMonth } from "./billing.js";
import { DEFAULT_TENANT_ID } from "../db/schema.js";

export { getPlanLimits, isUnlimited } from "../config/plans.js";
export { PLAN_META, PLAN_ORDER, canUpgrade, getPlanMeta } from "../config/plans.js";
export type { PlanId, PlanMeta } from "../config/plans.js";

export interface LimitCheckResult {
  allowed: boolean;
  used: number;
  limit: number;
  plan: string;
  message?: string;
}

export async function getTenantPlan(tenantId: string): Promise<string> {
  const client = getConvexClient();
  return await client.query(api.tenants.getPlan, {
    tenantId: tenantId || DEFAULT_TENANT_ID,
  });
}

export async function checkArticleLimit(
  tenantId: string,
  additionalArticles: number
): Promise<LimitCheckResult> {
  const effectiveTenant = tenantId || DEFAULT_TENANT_ID;
  const plan = await getTenantPlan(effectiveTenant);
  const limits = getPlanLimits(plan);
  const used = await getArticlesUsedThisMonth(effectiveTenant);

  if (isUnlimited(plan)) {
    return { allowed: true, used, limit: -1, plan };
  }

  const limit = limits.articles_per_month;
  const wouldBe = used + additionalArticles;

  if (wouldBe > limit) {
    return {
      allowed: false,
      used,
      limit,
      plan,
      message: `Plan limiti aşıldı. Bu ay ${used}/${limit} makale kullanıldı. ${additionalArticles} makale daha eklenemez. Planı yükseltin.`,
    };
  }

  return { allowed: true, used, limit, plan };
}
