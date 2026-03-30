import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { outputsDir } from "@/lib/paths";
import { generateJsonLdFromOutput } from "@/lib/jsonLd";
import { getArticleBySlugOrFile, updateArticleBySlug } from "@/lib/articleSource";
import { getTenantFromRequest } from "@/lib/tenantFromRequest";

function safeSlug(s: string): string {
  return s.replace(/[^a-z0-9-]/gi, "").toLowerCase();
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!slug) {
    return NextResponse.json({ error: "Slug required" }, { status: 400 });
  }

  const tenantId = await getTenantFromRequest(request);

  const data = await getArticleBySlugOrFile(safeSlug(slug), tenantId);
  if (data) {
    return NextResponse.json(data);
  }
  return NextResponse.json({ error: "Article not found" }, { status: 404 });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!slug) {
    return NextResponse.json({ error: "Slug required" }, { status: 400 });
  }

  const currentSafeSlug = safeSlug(slug);
  const tenantId = await getTenantFromRequest(request);

  const body = await request.json().catch(() => ({}));
  if (typeof body !== "object" || body === null) {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const result = await updateArticleBySlug(
    currentSafeSlug,
    {
      title: body.title != null ? String(body.title) : undefined,
      content: body.content != null ? String(body.content) : undefined,
      metaDescription: body.metaDescription != null ? String(body.metaDescription) : undefined,
      excerpt: body.excerpt != null ? String(body.excerpt) : undefined,
    },
    tenantId
  );

  if (result.ok) {
    return NextResponse.json({ ok: true, slug: result.slug });
  }

  const filePath = path.join(outputsDir, `${currentSafeSlug}.json`);
  let data: Record<string, unknown>;
  try {
    const content = await fs.readFile(filePath, "utf-8");
    data = JSON.parse(content);
    const fileTenantId = (data.tenant_id as string | undefined) ?? "default";
    if (fileTenantId !== tenantId) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }
    throw err;
  }

  const newSlug = body.slug != null ? safeSlug(String(body.slug)) : currentSafeSlug;
  if (!newSlug) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }

  if (body.title != null) {
    const seo = (data.seo_output as Record<string, unknown>) ?? {};
    data.seo_output = { ...seo, title: String(body.title), meta_title: String(body.title) };
    const pub = (data.publisher_output as Record<string, unknown>) ?? {};
    if (pub.status !== "blocked") {
      data.publisher_output = { ...pub, title: String(body.title), metaTitle: String(body.title) };
    }
  }

  if (body.metaDescription != null) {
    const seo = (data.seo_output as Record<string, unknown>) ?? {};
    data.seo_output = { ...seo, metaDescription: String(body.metaDescription) };
    const pub = (data.publisher_output as Record<string, unknown>) ?? {};
    if (pub.status !== "blocked") {
      data.publisher_output = { ...pub, metaDescription: String(body.metaDescription) };
    }
  }

  if (body.content != null) {
    const writer = (data.writer_output as Record<string, unknown>) ?? {};
    data.writer_output = { ...writer, content: String(body.content) };
    const pub = (data.publisher_output as Record<string, unknown>) ?? {};
    if (pub.status !== "blocked") {
      data.publisher_output = {
        ...pub,
        html: String(body.content),
        finalContent: String(body.content),
      };
    }
  }

  if (body.excerpt != null) {
    const pub = (data.publisher_output as Record<string, unknown>) ?? {};
    if (pub.status !== "blocked") {
      data.publisher_output = { ...pub, excerpt: String(body.excerpt) };
    }
  }

  if (newSlug !== currentSafeSlug) {
    data.slug = newSlug;
    const seo = (data.seo_output as Record<string, unknown>) ?? {};
    data.seo_output = { ...seo, slug: newSlug };
    const writer = (data.writer_output as Record<string, unknown>) ?? {};
    data.writer_output = { ...writer, slug: newSlug };
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3002";
  const jsonLd = generateJsonLdFromOutput(data as Record<string, unknown>, {
    baseUrl,
  });
  const pub = (data.publisher_output as Record<string, unknown>) ?? {};
  if (pub.status !== "blocked") {
    data.publisher_output = { ...pub, schema: jsonLd };
  }

  const finalPath =
    newSlug !== currentSafeSlug
      ? path.join(outputsDir, `${newSlug}.json`)
      : filePath;

  if (newSlug !== currentSafeSlug) {
    await fs.writeFile(finalPath, JSON.stringify(data, null, 2), "utf-8");
    await fs.unlink(filePath).catch(() => {});
  } else {
    await fs.writeFile(finalPath, JSON.stringify(data, null, 2), "utf-8");
  }

  return NextResponse.json({ ok: true, slug: data.slug });
}
