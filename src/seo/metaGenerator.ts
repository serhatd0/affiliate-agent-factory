/**
 * Meta description and excerpt generator.
 * Deterministic.
 */

const META_DESCRIPTION_MAX_LEN = 155;
const EXCERPT_MAX_LEN = 300;

export interface MetaGeneratorInput {
  content?: string;
  articleTitle?: string;
  productCount?: number;
  language?: string;
}

export interface MetaGeneratorOutput {
  meta_description: string;
  excerpt: string;
}

function extractFirstParagraph(html: string, maxLen: number): string {
  const stripped = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (stripped.length <= maxLen) return stripped;
  const slice = stripped.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > maxLen * 0.5 ? slice.slice(0, lastSpace) : slice) + "...";
}

export function generateMeta(input: MetaGeneratorInput): MetaGeneratorOutput {
  const { content = "", articleTitle = "", productCount, language = "en" } = input;

  const isTr = language === "tr";
  const count = productCount ?? 10;
  const templateMeta = isTr
    ? `${articleTitle}. ${count} ürün karşılaştırması ve önerileri.`
    : `${articleTitle}. Compare ${count} products and find the best options.`;
  const templateExcerpt = isTr
    ? `${articleTitle}. Detaylı inceleme ve satın alma rehberi.`
    : `${articleTitle}. Detailed review and buying guide.`;

  let meta_description = templateMeta;
  let excerpt = templateExcerpt;

  if (content && content.length > 50) {
    const fromContent = extractFirstParagraph(content, META_DESCRIPTION_MAX_LEN);
    if (fromContent.length >= 30) {
      meta_description = fromContent.length > META_DESCRIPTION_MAX_LEN
        ? fromContent.slice(0, META_DESCRIPTION_MAX_LEN - 3).trim() + "..."
        : fromContent;
    }
    const excerptFromContent = extractFirstParagraph(content, EXCERPT_MAX_LEN);
    if (excerptFromContent.length >= 50) {
      excerpt = excerptFromContent;
    }
  }

  return { meta_description, excerpt };
}
