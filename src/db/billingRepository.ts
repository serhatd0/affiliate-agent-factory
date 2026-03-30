/**
 * Billing events repository.
 */

import { getDb, uuid } from "./db.js";

export function insertBillingEvent(
  tenantId: string,
  eventType: "article_generated" | "api_call",
  quantity = 1
): void {
  const database = getDb();
  const id = uuid();
  const now = new Date().toISOString();
  database
    .prepare(
      `INSERT INTO billing_events (id, tenant_id, event_type, quantity, created_at) VALUES (?, ?, ?, ?, ?)`
    )
    .run(id, tenantId, eventType, quantity, now);
}

export interface BillingEventRow {
  id: string;
  tenant_id: string;
  event_type: string;
  quantity: number;
  created_at: string;
}

export function listBillingEvents(options?: {
  tenant_id?: string;
  limit?: number;
  offset?: number;
}): BillingEventRow[] {
  const database = getDb();
  let sql = "SELECT * FROM billing_events";
  const params: unknown[] = [];
  if (options?.tenant_id) {
    sql += " WHERE tenant_id = ?";
    params.push(options.tenant_id);
  }
  sql += " ORDER BY created_at DESC";
  if (options?.limit) {
    sql += " LIMIT ?";
    params.push(options.limit);
  }
  if (options?.offset) {
    sql += " OFFSET ?";
    params.push(options.offset);
  }
  const rows = database.prepare(sql).all(...params) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: r.id as string,
    tenant_id: r.tenant_id as string,
    event_type: r.event_type as string,
    quantity: (r.quantity as number) ?? 1,
    created_at: r.created_at as string,
  }));
}

export function getBillingSummary(tenantId?: string): { articles: number; api_calls: number } {
  const database = getDb();
  let sql = "SELECT event_type, SUM(quantity) as total FROM billing_events";
  const params: unknown[] = [];
  if (tenantId) {
    sql += " WHERE tenant_id = ?";
    params.push(tenantId);
  }
  sql += " GROUP BY event_type";
  const rows = database.prepare(sql).all(...params) as Array<{ event_type: string; total: number }>;
  const articles = rows.find((r) => r.event_type === "article_generated")?.total ?? 0;
  const api_calls = rows.find((r) => r.event_type === "api_call")?.total ?? 0;
  return { articles, api_calls };
}

/** Articles generated this month for a tenant (for plan limit check). */
export function getArticlesUsedThisMonth(tenantId: string): number {
  const database = getDb();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const startOfMonth = `${year}-${String(month).padStart(2, "0")}-01T00:00:00.000Z`;
  const endOfMonth = month === 12
    ? `${year + 1}-01-01T00:00:00.000Z`
    : `${year}-${String(month + 1).padStart(2, "0")}-01T00:00:00.000Z`;

  const row = database
    .prepare(
      `SELECT COALESCE(SUM(quantity), 0) as total FROM billing_events
       WHERE tenant_id = ? AND event_type = 'article_generated'
       AND created_at >= ? AND created_at < ?`
    )
    .get(tenantId, startOfMonth, endOfMonth) as { total: number };
  return row?.total ?? 0;
}
