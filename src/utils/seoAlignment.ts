/**
 * SEO-to-article alignment: compare seo_output.headings with actual headings in content.
 */

function normalizeForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractHeadingsFromHtml(html: string): string[] {
  const regex = /<h[1-6][^>]*>([^<]*)<\/h[1-6]>/gi;
  const headings: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null) {
    headings.push(m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
  }
  return headings;
}

function headingsOverlap(a: string, b: string): boolean {
  const na = normalizeForCompare(a);
  const nb = normalizeForCompare(b);
  if (na === nb) return true;
  if (na.length < 4 || nb.length < 4) return false;
  const naWords = na.split(/\s+/).filter((w) => w.length > 1);
  const nbWords = nb.split(/\s+/).filter((w) => w.length > 1);
  const overlap = naWords.filter((w) => nbWords.includes(w)).length;
  return overlap >= Math.min(naWords.length, nbWords.length) * 0.6;
}

export interface SeoAlignmentResult {
  valid: boolean;
  missingSections: string[];
  suggestions: string[];
}

export function validateSeoAlignment(
  seoHeadings: string[],
  contentHtml: string
): SeoAlignmentResult {
  const contentHeadings = extractHeadingsFromHtml(contentHtml);
  const missingSections: string[] = [];
  const suggestions: string[] = [];

  for (const seoH of seoHeadings) {
    if (!seoH.trim()) continue;
    const found = contentHeadings.some((ch) => headingsOverlap(seoH, ch));
    if (!found) {
      missingSections.push(seoH);
    }
  }

  if (missingSections.length > 0) {
    suggestions.push(
      `Consider adding sections for: ${missingSections.slice(0, 5).join(", ")}${missingSections.length > 5 ? "..." : ""}`
    );
  }

  return {
    valid: missingSections.length === 0,
    missingSections,
    suggestions,
  };
}
