/**
 * Deterministic title-to-product-count validation.
 * If title says "Top N", grounded and article product counts must both equal N.
 * Returns issues and optionally a corrected title.
 */

export interface TitleCountIssue {
  type: "product_count_mismatch";
  location: string;
  evidence: string;
  reason: string;
}

export interface TitleCountResult {
  valid: boolean;
  issues: TitleCountIssue[];
  correctedTitle: string | null;
}

const TOP_N_REGEX = /Top\s+(\d+)\s+/i;
const EN_İYİ_N_REGEX = /En\s+İyi\s+(\d+)\s+/i;

export function extractTitleNumber(title: string): number | null {
  const topMatch = title.match(TOP_N_REGEX);
  if (topMatch) return parseInt(topMatch[1], 10);
  const enIyiMatch = title.match(EN_İYİ_N_REGEX);
  if (enIyiMatch) return parseInt(enIyiMatch[1], 10);
  return null;
}

export function validateTitleProductCount(
  title: string,
  groundedCount: number,
  articleProductCount: number
): TitleCountResult {
  const issues: TitleCountIssue[] = [];
  const expectedN = extractTitleNumber(title);

  if (expectedN == null) {
    return { valid: true, issues: [], correctedTitle: null };
  }

  const groundedMatch = groundedCount === expectedN;
  const articleMatch = articleProductCount === expectedN;

  if (!groundedMatch || !articleMatch) {
    const details: string[] = [];
    if (!groundedMatch) details.push(`grounding has ${groundedCount} products`);
    if (!articleMatch) details.push(`article covers ${articleProductCount} products`);
    issues.push({
      type: "product_count_mismatch",
      location: "seo_output.title",
      evidence: `Title: "${title}", expected ${expectedN}, ${details.join("; ")}`,
      reason: `Title states "Top ${expectedN}" but ${details.join(" and ")}. Count must match.`,
    });
  }

  const actualCount = Math.min(groundedCount, articleProductCount);
  let correctedTitle: string | null = null;
  if (issues.length > 0 && actualCount > 0) {
    if (EN_İYİ_N_REGEX.test(title)) {
      correctedTitle = title.replace(EN_İYİ_N_REGEX, `En İyi ${actualCount} `);
    } else {
      correctedTitle = title.replace(TOP_N_REGEX, `Top ${actualCount} `);
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    correctedTitle,
  };
}
