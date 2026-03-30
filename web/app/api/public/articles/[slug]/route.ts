import { NextResponse } from "next/server";
import { getArticleBySlugOrFile } from "@/lib/articleSource";
import { getTenantFromRequest } from "@/lib/apiAuth";
import { generateJsonLdFromOutput } from "@/lib/jsonLd";

function safeSlug(s: string): string {
  return s.replace(/[^a-z0-9-]/gi, "").toLowerCase();
}

function corsHeaders(origin: string | null): HeadersInit {
  const allowOrigin =
    process.env.API_CORS_ORIGIN ?? origin ?? "*";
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

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!slug) {
    return NextResponse.json(
      { error: "Slug required" },
      { status: 400, headers: corsHeaders("*") }
    );
  }

  const ctx = await getTenantFromRequest(request);
  const apiKey = process.env.API_PUBLIC_KEY;
  if (apiKey && !ctx.valid) {
    return NextResponse.json(
      { error: "Invalid or missing API key" },
      { status: 401, headers: corsHeaders("*") }
    );
  }

  const data = await getArticleBySlugOrFile(safeSlug(slug), ctx.tenant_id);
  if (!data) {
    return NextResponse.json(
      { error: "Article not found" },
      { status: 404, headers: corsHeaders("*") }
    );
  }

  const pub = data.publisher_output as Record<string, unknown> | undefined;
  const seo = data.seo_output as Record<string, unknown> | undefined;
  const writer = data.writer_output as Record<string, unknown> | undefined;

  const html =
    (pub?.html as string) ??
    (pub?.finalContent as string) ??
    (writer?.content as string) ??
    "";

  const title =
    (pub?.title as string) ??
    (seo?.title as string) ??
    (writer?.slug as string) ??
    (data.slug as string) ??
    "";

  const hasValidSchema =
    pub?.schema &&
    typeof pub.schema === "object" &&
    "@graph" in (pub.schema as object);

  const url = new URL(request.url);
  const baseUrl =
    url.searchParams.get("embedUrl") ??
    process.env.NEXT_PUBLIC_BASE_URL ??
    url.origin;

  const schema = hasValidSchema
    ? (pub!.schema as object)
    : generateJsonLdFromOutput(data, {
        baseUrl,
        siteName: process.env.API_SITE_NAME,
      });

  const response = {
    slug: data.slug,
    title,
    content: html,
    metaDescription:
      (pub?.metaDescription as string) ?? (seo?.metaDescription as string) ?? "",
    excerpt: (pub?.excerpt as string) ?? "",
    schema,
    featured_image: data.featured_image as string | undefined,
    publishedAt: pub?.publishedAt as string | undefined,
    publish_ready: (pub?.publish_ready as boolean) ?? false,
  };

  return NextResponse.json(response, {
    headers: corsHeaders(request.headers.get("origin")),
  });
}
