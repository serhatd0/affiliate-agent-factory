/**
 * Publish target repository.
 */

import { getDb } from "./db.js";
import type { PublishTarget } from "../publishing/types.js";

export function getPublishTargetById(id: string): PublishTarget | null {
  const database = getDb();
  const row = database.prepare("SELECT * FROM publish_targets WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? rowToTarget(row) : null;
}

export function getPublishTargetsBySiteId(siteId: string): PublishTarget[] {
  const database = getDb();
  const rows = database
    .prepare("SELECT * FROM publish_targets WHERE site_id = ? ORDER BY created_at ASC")
    .all(siteId) as Record<string, unknown>[];
  return rows.map(rowToTarget);
}

export function getDefaultPublishTargetForSite(siteId: string): PublishTarget | null {
  const targets = getPublishTargetsBySiteId(siteId);
  return targets[0] ?? null;
}

function rowToTarget(row: Record<string, unknown>): PublishTarget {
  return {
    id: row.id as string,
    site_id: row.site_id as string,
    type: row.type as "wordpress" | "webhook" | "custom_api",
    endpoint: row.endpoint as string,
    config: (row.config as string) || null,
  };
}
