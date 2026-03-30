/**
 * Audit log repository.
 */

import { getDb, uuid } from "./db.js";

export function insertAuditLog(params: {
  tenant_id?: string;
  actor?: string;
  action: string;
  resource?: string;
  details?: Record<string, unknown>;
}): void {
  const database = getDb();
  const id = uuid();
  const now = new Date().toISOString();
  const detailsStr = params.details ? JSON.stringify(params.details) : null;
  database
    .prepare(
      `INSERT INTO audit_log (id, tenant_id, actor, action, resource, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      params.tenant_id ?? null,
      params.actor ?? null,
      params.action,
      params.resource ?? null,
      detailsStr,
      now
    );
}
