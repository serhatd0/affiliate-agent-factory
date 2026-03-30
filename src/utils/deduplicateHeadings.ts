/**
 * Heading deduplication: prevents H1 from being repeated as internal section headings.
 * Normalizes headings (case, punctuation, spaces) and replaces duplicates with specific alternatives.
 */

const REPLACEMENT_HEADINGS = [
  "Our Top Picks",
  "Best Picks by Category",
  "Detailed Reviews",
  "Top Recommendations",
];

function normalizeHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function headingsMatch(a: string, b: string): boolean {
  const na = normalizeHeading(a);
  const nb = normalizeHeading(b);
  if (na === nb) return true;
  if (na.length < 5 || nb.length < 5) return false;
  const naWords = na.split(/\s+/).filter((w) => w.length > 1);
  const nbWords = nb.split(/\s+/).filter((w) => w.length > 1);
  const overlap = naWords.filter((w) => nbWords.includes(w)).length;
  return overlap >= Math.min(naWords.length, nbWords.length) * 0.85;
}

export interface HeadingMatch {
  tag: string;
  fullMatch: string;
  innerText: string;
  index: number;
}

function extractH1(html: string): string | null {
  const m = html.match(/<h1[^>]*>([^<]*)<\/h1>/i);
  return m ? m[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() : null;
}

function extractSectionHeadings(html: string): HeadingMatch[] {
  const regex = /<(h[2-6])[^>]*>([^<]*)<\/\1>/gi;
  const matches: HeadingMatch[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null) {
    const innerText = m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    matches.push({
      tag: m[1].toLowerCase(),
      fullMatch: m[0],
      innerText,
      index: m.index,
    });
  }
  return matches;
}

/**
 * Replaces section headings that duplicate the H1 with a more specific alternative.
 * Returns modified HTML.
 */
export function deduplicateHeadingsInContent(
  html: string,
  articleTitle?: string | null
): { content: string; replaced: Array<{ from: string; to: string }> } {
  const h1Text = articleTitle ?? extractH1(html);
  if (!h1Text) return { content: html, replaced: [] };

  const sectionHeadings = extractSectionHeadings(html);
  const toReplace = sectionHeadings
    .filter((sh) => headingsMatch(sh.innerText, h1Text))
    .map((sh, i) => ({
      ...sh,
      replacement: REPLACEMENT_HEADINGS[i % REPLACEMENT_HEADINGS.length],
    }));

  if (toReplace.length === 0) return { content: html, replaced: [] };

  const replaced = toReplace.map(({ innerText, replacement }) => ({ from: innerText, to: replacement }));

  let result = html;
  for (const { fullMatch, tag, replacement } of toReplace) {
    const newHeading = `<${tag}>${replacement}</${tag}>`;
    result = result.replace(fullMatch, newHeading);
  }

  return { content: result, replaced };
}
