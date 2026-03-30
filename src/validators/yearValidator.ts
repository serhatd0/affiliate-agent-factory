/**
 * Year validation that distinguishes:
 * - editorial_year_reference: article-level (title, meta, H1, intro, headings) → reject if outdated
 * - product_model_year: years in verified grounded product names → never reject
 */

const YEAR_REGEX = /\b(19\d{2}|20\d{2})\b/g;

export interface YearValidationIssue {
  type: "outdated_year" | "suspicious_future";
  location: string;
  evidence: string;
  reason: string;
  classification?: "editorial_year_reference" | "product_model_year";
}

export interface YearValidationResult {
  valid: boolean;
  issues: YearValidationIssue[];
}

export interface YearValidationSource {
  name: string;
  text: string;
  /** "editorial" = always reject outdated (title, meta, etc.); "content" = check against grounded product names */
  context: "editorial" | "content";
}

function extractYears(text: string): Array<{ year: number; match: string; index: number }> {
  const results: Array<{ year: number; match: string; index: number }> = [];
  let m: RegExpExecArray | null;
  const re = new RegExp(YEAR_REGEX.source, "g");
  while ((m = re.exec(text)) !== null) {
    const charBefore = m.index > 0 ? text[m.index - 1] : "";
    if (charBefore === "$" || charBefore === ",") continue;
    if (charBefore === "-" && m.index >= 2 && /\d/.test(text[m.index - 2])) continue;
    const charAfter = m.index + m[1].length < text.length ? text[m.index + m[1].length] : "";
    if (charAfter === "." || (charAfter === "," && m.index + m[1].length + 1 < text.length && /\d/.test(text[m.index + m[1].length + 1]))) continue;
    results.push({
      year: parseInt(m[1], 10),
      match: m[1],
      index: m.index,
    });
  }
  return results;
}

/** Grounded product names that contain a year (for matching) */
function getProductNamesWithYears(groundedProducts: Array<{ name: string }>): string[] {
  return groundedProducts.filter((p) => YEAR_REGEX.test(p.name)).map((p) => p.name);
}

/**
 * Check if a year at the given index is part of a grounded product name in the text.
 * Returns true if the year appears within an occurrence of any grounded product name.
 */
function isYearInGroundedProductName(
  text: string,
  yearIndex: number,
  yearStr: string,
  productNamesWithYears: string[]
): boolean {
  if (productNamesWithYears.length === 0) return false;

  for (const productName of productNamesWithYears) {
    if (!productName.includes(yearStr)) continue;
    let pos = 0;
    while (true) {
      const idx = text.indexOf(productName, pos);
      if (idx === -1) break;
      const start = idx;
      const end = idx + productName.length;
      if (yearIndex >= start && yearIndex + yearStr.length <= end) {
        return true;
      }
      pos = idx + 1;
    }
  }
  return false;
}

export function validateYears(
  sources: YearValidationSource[],
  currentYear: number,
  groundedProducts?: Array<{ name: string }>
): YearValidationResult {
  const issues: YearValidationIssue[] = [];
  const productNamesWithYears = groundedProducts ? getProductNamesWithYears(groundedProducts) : [];

  for (const source of sources) {
    if (!source.text || typeof source.text !== "string") continue;

    const years = extractYears(source.text);

    for (const { year, match, index } of years) {
      if (year === currentYear) continue;

      if (year < currentYear) {
        if (source.context === "editorial") {
          issues.push({
            type: "outdated_year",
            location: source.name,
            evidence: match,
            reason: `Editorial context contains outdated year ${match}, current year is ${currentYear}`,
            classification: "editorial_year_reference",
          });
        } else {
          const inProduct = isYearInGroundedProductName(
            source.text,
            index,
            match,
            productNamesWithYears
          );
          if (!inProduct) {
            issues.push({
              type: "outdated_year",
              location: source.name,
              evidence: source.text.slice(Math.max(0, index - 20), index + match.length + 20).replace(/\s+/g, " ").trim(),
              reason: `Content contains outdated year ${match} (not in product name), current year is ${currentYear}`,
              classification: "editorial_year_reference",
            });
          }
        }
      } else if (year > currentYear + 1) {
        if (source.context === "editorial") {
          issues.push({
            type: "suspicious_future",
            location: source.name,
            evidence: match,
            reason: `Suspicious future year ${match}, current year is ${currentYear}`,
          });
        } else {
          const inProduct = isYearInGroundedProductName(
            source.text,
            index,
            match,
            productNamesWithYears
          );
          if (!inProduct) {
            issues.push({
              type: "suspicious_future",
              location: source.name,
              evidence: match,
              reason: `Suspicious future year ${match}, current year is ${currentYear}`,
            });
          }
        }
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
