/**
 * Plan limit checks for SaaS.
 */

import { getDb } from "./db.js";
import { getPlanLimits, isUnlimited } from "../../config/plans.js";
import { getArticlesUsedThisMonth } from "./billingRepository.js";
import { DEFAULT_TENANT_ID } from "./schema.js";

export { getPlanLimits, isUnlimited } from "../../config/plans.js";
export { PLAN_META, PLAN_ORDER, canUpgrade, getPlanMeta } from "../../config/plans.js";
export type { PlanId, PlanMeta } from "../../config/plans.js";

export interface LimitCheckResult {
  allowed: boolean;
  used: number;
  limit: number;
  plan: string;
  message?: string;
}

export function getTenantPlan(tenantId: string): string {
  const database = getDb();
  const row = database
    .prepare("SELECT plan FROM tenants WHERE id = ?")
    .get(tenantId || DEFAULT_TENANT_ID) as { plan?: string } | undefined;
  return row?.plan ?? "free";
}

export function checkArticleLimit(
  tenantId: string,
  additionalArticles: number
): LimitCheckResult {
  const effectiveTenant = tenantId || DEFAULT_TENANT_ID;
  const plan = getTenantPlan(effectiveTenant);
  const limits = getPlanLimits(plan);
  const used = getArticlesUsedThisMonth(effectiveTenant);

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
