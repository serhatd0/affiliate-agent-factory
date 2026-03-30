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
    const name = body?.name?.trim();
    if (!email || !password) {
      return NextResponse.json(
        { error: "email and password are required" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }
    const client = getConvexServerClient();
    const hash = hashPassword(password);
    const userId = await client.mutation(api.users.create, {
      email,
      passwordHash: hash,
      role: "owner",
    });
    const tenant = await client.query(api.tenants.getBySlug, { slug: "default" });
    if (tenant) {
      await client.mutation(api.tenantMemberships.add, {
        userId,
        tenantId: tenant._id,
        role: "owner",
      });
    }
    const token = await createSession({
      userId,
      email,
      tenantId: tenant?._id?.toString(),
      role: "owner",
    });
    await setSessionCookie(token);
    return NextResponse.json({ success: true, userId });
  } catch (err) {
    console.error("[Auth] Register error:", err);
    const msg = err instanceof Error ? err.message : "Registration failed";
    if (msg.includes("already registered")) {
      return NextResponse.json({ error: msg }, { status: 409 });
    }
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
