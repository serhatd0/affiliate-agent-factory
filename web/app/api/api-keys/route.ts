import { createHash, randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getConvexServerClient, api } from "@/lib/convexServer";

function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const name = body?.name?.trim();
    if (!name) {
      return NextResponse.json(
        { error: "name is required" },
        { status: 400 }
      );
    }

    const expiresInDays = body?.expiresInDays;
    let expiresAt: number | undefined;
    if (expiresInDays != null && typeof expiresInDays === "number" && expiresInDays > 0) {
      expiresAt = Date.now() + expiresInDays * 24 * 60 * 60 * 1000;
    }

    const client = getConvexServerClient();
    const tenant = await client.query(api.tenants.getBySlug, { slug: "default" });
    if (!tenant) {
      return NextResponse.json(
        { error: "Tenant not found" },
        { status: 404 }
      );
    }

    const plainKey = `aa_${randomBytes(24).toString("hex")}`;
    const keyHash = hashApiKey(plainKey);

    await client.mutation(api.apiKeys.create, {
      tenantId: tenant._id,
      name,
      keyHash,
      expiresAt,
    });

    return NextResponse.json({ key: plainKey });
  } catch (err) {
    console.error("[API Keys] Create error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create API key" },
      { status: 500 }
    );
  }
}
