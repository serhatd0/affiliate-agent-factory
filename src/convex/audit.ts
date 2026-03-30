/**
 * Convex-backed audit log. Replaces auditRepository when CONVEX_URL is set.
 */

import { getConvexClient } from "./client.js";
import { api } from "./api.js";

export async function insertAuditLog(params: {
  tenant_id?: string;
  actor?: string;
  action: string;
  resource?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const client = getConvexClient();
  await client.mutation(api.audit.insert, {
    tenantId: params.tenant_id,
    actor: params.actor,
    action: params.action,
    resource: params.resource,
    details: params.details ? JSON.stringify(params.details) : undefined,
  });
}
