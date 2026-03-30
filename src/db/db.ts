/**
 * Central DB client for SaaS. Shared between worker and API.
 */

import Database from "better-sqlite3";
import { join } from "node:path";
import { mkdirSync, existsSync } from "node:fs";
import { SCHEMA_SQL, DEFAULT_TENANT_ID, DEFAULT_SITE_ID } from "./schema.js";

function getDbPath(): string {
  const cwd = process.cwd();
  const projectRoot = cwd.endsWith("web") ? join(cwd, "..") : cwd;
  const dataDir = join(projectRoot, "data");
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }
  return join(dataDir, "queue.db");
}

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!db) {
    const path = getDbPath();
    db = new Database(path);
    runMigrations(db);
  }
  return db;
}

export function getDbPathExport(): string {
  return getDbPath();
}

function runMigrations(database: Database.Database): void {
  database.exec(SCHEMA_SQL);

  // Add tenant_id, site_id to jobs if missing (SQLite has no IF NOT EXISTS for columns)
  const tableInfo = database.prepare("PRAGMA table_info(jobs)").all() as Array<{ name: string }>;
  const hasTenantId = tableInfo.some((c) => c.name === "tenant_id");
  if (!hasTenantId) {
    database.exec("ALTER TABLE jobs ADD COLUMN tenant_id TEXT");
    database.exec("ALTER TABLE jobs ADD COLUMN site_id TEXT");
    database.exec("CREATE INDEX IF NOT EXISTS idx_jobs_tenant ON jobs(tenant_id)");
  }

  // Ensure default tenant and site exist
  const tenant = database.prepare("SELECT id FROM tenants WHERE id = ?").get(DEFAULT_TENANT_ID);
  if (!tenant) {
    const now = new Date().toISOString();
    database
      .prepare(
        `INSERT INTO tenants (id, name, plan, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(DEFAULT_TENANT_ID, "Default", "free", "active", now, now);
  }

  const site = database.prepare("SELECT id FROM sites WHERE id = ?").get(DEFAULT_SITE_ID);
  if (!site) {
    const now = new Date().toISOString();
    database
      .prepare(
        `INSERT INTO sites (id, tenant_id, domain, locale, cms_type, permalink_mode, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(DEFAULT_SITE_ID, DEFAULT_TENANT_ID, "localhost", "tr-TR", "wordpress", "post-name", now);
  }
}

export function uuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
