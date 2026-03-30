/**
 * API key authentication. Resolves tenant from X-API-Key or Authorization header.
 * Uses Convex for api_keys lookup.
 */

import { createHash } from "crypto";
import { getConvexServerClient, api } from "./convexServer";

export interface TenantContext {
  tenant_id: string;
  valid: boolean;
}

function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function getTenantFromRequest(request: Request): Promise<TenantContext> {
  const apiKey =
    request.headers.get("X-API-Key")?.trim() ||
    request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();

  const envKey = process.env.API_PUBLIC_KEY?.trim();
  if (envKey && apiKey === envKey) {
    return { tenant_id: "default", valid: true };
  }

  if (apiKey) {
    try {
      const client = getConvexServerClient();
      const keyHash = hashApiKey(apiKey);
      const tenant = await client.query(api.apiKeys.getTenantByKeyHash, {
        keyHash,
      });
      if (tenant) {
        return {
          tenant_id: tenant.slug ?? String(tenant._id),
          valid: true,
        };
      }
    } catch {
      // Convex may not be ready
    }
  }

  return { tenant_id: "default", valid: !envKey };
}

export async function requireApiKey(request: Request): Promise<TenantContext | null> {
  const ctx = await getTenantFromRequest(request);
  if (ctx.valid) return ctx;
  return null;
}
