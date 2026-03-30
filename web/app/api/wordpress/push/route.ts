import { NextResponse } from "next/server";
import { getArticleBySlugOrFile } from "@/lib/articleSource";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { publishWithTarget } from "@publish/publishResolver";
import type { Id } from "@/convex/_generated/dataModel";

function safeSlug(s: string): string {
  return s.replace(/[^a-z0-9-]/gi, "").toLowerCase();
}

export async function POST(request: Request) {
  let body: {
    slug?: string;
    slugs?: string[];
    status?: "publish" | "draft";
    target_id?: string;
    site_id?: string;
    tenant_id?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  }

  const targetId = body.target_id?.trim();
  const siteId = body.site_id?.trim();
  const tenantSlug = body.tenant_id?.trim() || "default";
  let target: { id: string; site_id: string; type: "wordpress" | "webhook" | "custom_api"; endpoint: string; config: string | null } | null = null;
  const client = getConvexServerClient();

  if (targetId) {
    const t = await client.query(api.publishTargets.getById, { id: targetId as Id<"publish_targets"> });
    if (t) target = { id: t._id, site_id: t.siteId, type: t.type as "wordpress" | "webhook" | "custom_api", endpoint: t.endpoint, config: t.config ?? null };
  } else if (siteId) {
    const site = siteId === "default"
      ? await client.query(api.sites.getBySlug, { slug: "default" })
      : await client.query(api.sites.getById, { id: siteId as Id<"sites"> });
    if (site) {
      const t = await client.query(api.publishTargets.getDefaultForSite, { siteId: site._id });
      if (t) target = { id: t._id, site_id: t.siteId, type: t.type as "wordpress" | "webhook" | "custom_api", endpoint: t.endpoint, config: t.config ?? null };
    }
  } else {
    const sites = await client.query(api.sites.listByTenant, { tenantId: tenantSlug });
    const firstSite = sites[0];
    if (firstSite) {
      const t = await client.query(api.publishTargets.getDefaultForSite, { siteId: firstSite._id });
      if (t) target = { id: t._id, site_id: t.siteId, type: t.type as "wordpress" | "webhook" | "custom_api", endpoint: t.endpoint, config: t.config ?? null };
    }
  }

  if (target) {
    if (target.type === "wordpress") {
      const config = target.config ? (JSON.parse(target.config) as { user?: string; appPassword?: string }) : {};
      if (!config.user?.trim() || !config.appPassword?.trim()) {
        return NextResponse.json(
          {
            error:
              "WordPress bağlantısı eksik. Ayarlar → WordPress Bağlantıları veya Onboarding'den kullanıcı adı ve uygulama şifresi ekleyin.",
          },
          { status: 400 }
        );
      }
    }
    const wpStatus = body.status === "draft" ? "draft" : "publish";
    const slugs = body.slugs
      ? (body.slugs as string[]).map((s) => safeSlug(s)).filter(Boolean)
      : body.slug
        ? [safeSlug(String(body.slug))]
        : [];
    if (slugs.length === 0) {
      return NextResponse.json({ error: "Slug veya slugs gerekli" }, { status: 400 });
    }

    const tenantId = body.tenant_id?.trim() || undefined;
    const results: { slug: string; success: boolean; postId?: number; postUrl?: string; error?: string }[] = [];

    for (const slug of slugs) {
      const data = await getArticleBySlugOrFile(slug, tenantId);
      if (!data) {
        results.push({ slug, success: false, error: "Makale bulunamadı" });
        continue;
      }
      const pub = data.publisher_output as Record<string, unknown> | undefined;
      const seo = data.seo_output as Record<string, unknown> | undefined;
      const writer = data.writer_output as Record<string, unknown> | undefined;
      const title =
        (pub?.title as string) ??
        (seo?.title as string) ??
        (writer?.slug as string) ??
        (data.slug as string) ??
        slug;
      const html =
        (pub?.html as string) ??
        (pub?.finalContent as string) ??
        (writer?.content as string) ??
        "";
      const excerpt = (pub?.excerpt as string) ?? (seo?.metaDescription as string) ?? "";
      const featuredImage = data.featured_image as string | undefined;

      const result = await publishWithTarget(
        {
          title,
          slug,
          excerpt,
          content: html,
          featuredImageUrl: featuredImage,
          postStatus: wpStatus,
        },
        target
      );

      if (result.success) {
        results.push({
          slug,
          success: true,
          postId: result.postId as number | undefined,
          postUrl: result.postUrl,
        });
      } else {
        results.push({ slug, success: false, error: result.error });
      }
    }

    if (slugs.length === 1) {
      const r = results[0];
      if (!r.success) {
        return NextResponse.json(
          { error: r.error },
          { status: r.error === "Makale bulunamadı" ? 404 : 502 }
        );
      }
      return NextResponse.json({
        success: true,
        postId: r.postId,
        postUrl: r.postUrl,
      });
    }

    const failed = results.filter((r) => !r.success);
    return NextResponse.json({
      success: failed.length === 0,
      total: slugs.length,
      succeeded: results.filter((r) => r.success).length,
      failed: failed.length,
      results,
    });
  }

  return NextResponse.json(
    {
      error:
        "WordPress bağlantısı yapılandırılmamış. Önce Site ekleyin, sonra Onboarding → Yayın Hedefi veya Ayarlar → WordPress Bağlantıları üzerinden WordPress URL, kullanıcı adı ve uygulama şifresi ekleyin.",
    },
    { status: 400 }
  );
}
