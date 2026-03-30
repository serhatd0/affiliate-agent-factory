import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { DEFAULT_TENANT_ID } from "@/convex/schema";

/** GET /api/tenant/list — list tenants for current user */
export async function GET() {
  try {
    const session = await getSession();
    const client = getConvexServerClient();

    if (!session?.userId) {
      const defaultTenant = await client.query(api.tenants.getBySlug, {
        slug: DEFAULT_TENANT_ID,
      });
      return NextResponse.json({
        tenants: defaultTenant
          ? [{ id: defaultTenant._id, slug: defaultTenant.slug ?? DEFAULT_TENANT_ID, name: defaultTenant.name }]
          : [{ id: null, slug: DEFAULT_TENANT_ID, name: "Default" }],
      });
    }

    const tenants = await client.query(api.tenants.listByUser, {
      userId: session.userId,
    });

    const list = tenants
      .filter(Boolean)
      .map((t: { _id: string; slug?: string; name: string }) => ({
        id: t._id,
        slug: t.slug ?? DEFAULT_TENANT_ID,
        name: t.name,
      }));

    if (list.length === 0) {
      const defaultTenant = await client.query(api.tenants.getBySlug, {
        slug: DEFAULT_TENANT_ID,
      });
      if (defaultTenant) {
        list.push({
          id: defaultTenant._id,
          slug: defaultTenant.slug ?? DEFAULT_TENANT_ID,
          name: defaultTenant.name,
        });
      } else {
        list.push({ id: null, slug: DEFAULT_TENANT_ID, name: "Default" });
      }
    }

    return NextResponse.json({ tenants: list });
  } catch (err) {
    console.error("[Tenant List API] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list tenants" },
      { status: 500 }
    );
  }
}
