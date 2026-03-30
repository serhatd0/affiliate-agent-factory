import { NextResponse } from "next/server";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { createSession, setSessionCookie } from "@/lib/auth";
import { createHash } from "crypto";

function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = body?.email?.trim();
    const password = body?.password;
    if (!email || !password) {
      return NextResponse.json(
        { error: "email and password are required" },
        { status: 400 }
      );
    }
    const client = getConvexServerClient();
    const user = await client.query(api.users.getByEmail, { email });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }
    const hash = hashPassword(password);
    if (user.passwordHash !== hash) {
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }
    const memberships = await client.query(api.tenantMemberships.listByUser, {
      userId: user._id,
    });
    const tenantId = memberships[0]?.tenantId ?? undefined;
    const role = memberships[0]?.role ?? user.role;
    const token = await createSession({
      userId: user._id,
      email: user.email,
      tenantId: tenantId?.toString(),
      role,
    });
    await setSessionCookie(token);
    return NextResponse.json({ success: true, userId: user._id });
  } catch (err) {
    console.error("[Auth] Login error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed" },
      { status: 500 }
    );
  }
}
