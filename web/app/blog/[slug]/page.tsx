import { notFound } from "next/navigation";
import CopyJsonSection from "./CopyJsonSection";
import JsonLdSection from "./JsonLdSection";
import BlogArticleActions from "./BlogArticleActions";
import { generateJsonLdFromOutput } from "@/lib/jsonLd";
import { getArticleBySlugOrFile } from "@/lib/articleSource";
import { getTenantFromCookies } from "@/lib/tenantFromRequest";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenantId = await getTenantFromCookies();
  const data = await getArticleBySlugOrFile(slug, tenantId);
  if (!data) return { title: "Article Not Found" };

  const pub = data.publisher_output as Record<string, unknown> | undefined;
  const seo = data.seo_output as Record<string, unknown> | undefined;
  const writer = data.writer_output as Record<string, unknown> | undefined;
  const title =
    (pub?.title as string) ??
    (seo?.title as string) ??
    (writer?.slug as string) ??
    data.slug ??
    "Article";
  const metaDesc =
    (pub?.metaDescription as string) ?? (seo?.metaDescription as string) ?? "";
  const featuredImage = data.featured_image as string | undefined;

  return {
    title,
    description: metaDesc,
    ...(featuredImage && {
      openGraph: {
        images: [{ url: featuredImage }],
      },
    }),
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tenantId = await getTenantFromCookies();
  const data = await getArticleBySlugOrFile(slug, tenantId);
  if (!data) notFound();

  const pub = data.publisher_output as Record<string, unknown> | undefined;
  const writer = data.writer_output as Record<string, unknown> | undefined;
  const seo = data.seo_output as Record<string, unknown> | undefined;

  const html =
    (pub?.html as string) ||
    (pub?.finalContent as string) ||
    (writer?.content as string) ||
    "";

  const title =
    (pub?.title as string) ??
    (seo?.title as string) ??
    (writer?.slug as string) ??
    slug;

  const articleSlug = (data.slug as string) ?? slug;

  const hasValidPubSchema =
    pub?.schema &&
    typeof pub.schema === "object" &&
    "@graph" in (pub.schema as object) &&
    Array.isArray((pub.schema as { "@graph"?: unknown })["@graph"]);

  const jsonLd = hasValidPubSchema
    ? (pub!.schema as object)
    : generateJsonLdFromOutput(data as Record<string, unknown>, {
        baseUrl: process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3002",
      });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <article className="prose prose-gray dark:prose-invert max-w-none">
        <header className="mb-8">
          <div className="flex items-start justify-between gap-4 mb-2">
            <h1 className="text-3xl font-bold flex-1">{title}</h1>
            <BlogArticleActions slug={articleSlug} />
          </div>
        </header>
        <div
          className="prose prose-gray dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </article>
      <JsonLdSection jsonLd={jsonLd} />
      <CopyJsonSection data={data} />
    </>
  );
}
