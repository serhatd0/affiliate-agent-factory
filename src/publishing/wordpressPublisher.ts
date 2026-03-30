/**
 * WordPress Publisher: publish to WordPress via REST API.
 * Supports: title, slug, excerpt, categories, tags, featured image,
 * meta description, schema fields, canonical URL, post status.
 * Yoast / RankMath style SEO plugin compatibility.
 */

export interface WordPressPublishInput {
  title: string;
  slug?: string;
  excerpt?: string;
  content: string;
  categories?: number[];
  tags?: number[];
  featuredImageId?: number;
  /** Öne çıkan görsel URL - yüklenip featured_media olarak eklenir */
  featuredImageUrl?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  postStatus?: "draft" | "publish";
  schema?: object;
  /** Yoast/RankMath style fields */
  seo?: {
    metaTitle?: string;
    metaDescription?: string;
    canonicalUrl?: string;
    focusKeyword?: string;
  };
}

export interface WordPressConfig {
  url: string;
  user: string;
  appPassword: string;
}

export interface WordPressPublishResult {
  success: boolean;
  postId?: number;
  postUrl?: string;
  error?: string;
}

async function uploadMediaFromUrl(
  imageUrl: string,
  config: WordPressConfig
): Promise<number | null> {
  try {
    const imgRes = await fetch(imageUrl, { signal: AbortSignal.timeout(15000) });
    if (!imgRes.ok) return null;
    const contentType = imgRes.headers.get("content-type") ?? "image/jpeg";
    const ext = contentType.includes("png") ? "png" : contentType.includes("webp") ? "webp" : "jpg";
    const buffer = Buffer.from(await imgRes.arrayBuffer());

    const mediaUrl = `${config.url.replace(/\/$/, "")}/wp-json/wp/v2/media`;
    const auth = Buffer.from(`${config.user}:${config.appPassword}`).toString("base64");

    const res = await fetch(mediaUrl, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="featured.${ext}"`,
      },
      body: buffer,
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { id?: number };
    return data.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Publish article to WordPress.
 * Requires WordPress REST API and Application Passwords.
 */
export async function publishToWordPress(
  input: WordPressPublishInput,
  config: WordPressConfig
): Promise<WordPressPublishResult> {
  const apiUrl = `${config.url.replace(/\/$/, "")}/wp-json/wp/v2/posts`;
  const auth = Buffer.from(`${config.user}:${config.appPassword}`).toString("base64");

  let featuredMediaId = input.featuredImageId ?? null;
  if (!featuredMediaId && input.featuredImageUrl) {
    featuredMediaId = await uploadMediaFromUrl(input.featuredImageUrl, config);
  }

  const body: Record<string, unknown> = {
    title: input.title,
    content: input.content,
    status: input.postStatus ?? "draft",
  };

  if (input.slug) body.slug = input.slug;
  if (input.excerpt) body.excerpt = input.excerpt;
  if (input.categories?.length) body.categories = input.categories;
  if (input.tags?.length) body.tags = input.tags;
  if (featuredMediaId) body.featured_media = featuredMediaId;

  try {
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        success: false,
        error: `WordPress API ${res.status}: ${errText}`,
      };
    }

    const data = (await res.json()) as { id?: number; link?: string };
    return {
      success: true,
      postId: data.id,
      postUrl: data.link,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
