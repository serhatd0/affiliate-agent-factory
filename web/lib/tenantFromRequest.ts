/**
 * Request'ten veya cookie'den tenant_id alır.
 */

import { DEFAULT_TENANT_ID } from "@/convex/schema";

export async function getTenantFromRequest(request: Request): Promise<string> {
  const tenantFromQuery = new URL(request.url).searchParams.get("tenant_id")?.trim();
  if (tenantFromQuery) return tenantFromQuery;

  return getTenantFromCookies();
}

export async function getTenantFromCookies(): Promise<string> {
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  const tenantFromCookie = cookieStore.get("tenant_id")?.value?.trim();
  return tenantFromCookie ?? DEFAULT_TENANT_ID;
}
