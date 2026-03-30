import { NextResponse } from "next/server";
import { listAllOutputs } from "@/lib/articleSource";
import { getTenantFromRequest } from "@/lib/apiAuth";

function corsHeaders(origin: string | null): HeadersInit {
  const allowOrigin = process.env.API_CORS_ORIGIN ?? origin ?? "*";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-API-Key, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders("*"),
  });
}

export async function GET(request: Request) {
  const ctx = await getTenantFromRequest(request);
  const apiKey = process.env.API_PUBLIC_KEY;
  if (apiKey && !ctx.valid) {
    return NextResponse.json(
      { error: "Invalid or missing API key" },
      { status: 401, headers: corsHeaders("*") }
    );
  }

  const tenantId = ctx.tenant_id;
  const outputs = await listAllOutputs(tenantId);

  const url = new URL(request.url);
  const publishOnly = url.searchParams.get("published") === "1";
  const filtered = publishOnly ? outputs.filter((a) => a.publish_ready) : outputs;

  const articlesToReturn = filtered.map(({ mtime: _, source: __, ...a }) => a);

  return NextResponse.json(
    { articles: articlesToReturn },
    { headers: corsHeaders(request.headers.get("origin")) }
  );
}
