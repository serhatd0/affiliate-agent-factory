import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const TENANT_COOKIE = "tenant_id";

/** POST /api/tenant/switch — set active tenant (cookie) */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const tenantId = (body.tenant_id as string)?.trim() || "default";

    const cookieStore = await cookies();
    cookieStore.set(TENANT_COOKIE, tenantId, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });

    return NextResponse.json({ success: true, tenant_id: tenantId });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Switch failed" },
      { status: 500 }
    );
  }
}
