/**
 * Meta title generator - for meta tag (may differ from article title).
 * Deterministic. May truncate for meta tag length limits.
 */

const META_TITLE_MAX_LEN = 60;

export interface MetaTitleInput {
  article_title?: string;
  seo_title?: string;
  maxLength?: number;
}

export interface MetaTitleOutput {
  meta_title: string;
}

export function generateMetaTitle(input: MetaTitleInput): MetaTitleOutput {
  const source = input.article_title ?? input.seo_title ?? "";
  const maxLen = input.maxLength ?? META_TITLE_MAX_LEN;
  const meta_title =
    source.length > maxLen ? source.slice(0, maxLen - 3).trim() + "..." : source;
  return { meta_title: meta_title || "Article" };
}
