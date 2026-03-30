/**
 * Structural Validator: pre-Review validation.
 * Review Agent runs only if structural validation passes.
 * Deterministic - no AI.
 */

export interface StructuralValidationIssue {
  type: string;
  location: string;
  evidence: string;
  reason: string;
}

export interface StructuralValidationResult {
  valid: boolean;
  issues: StructuralValidationIssue[];
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function extractHeadings(html: string): Array<{ level: number; text: string }> {
  const regex = /<h([1-6])[^>]*>([^<]*)<\/h\1>/gi;
  const headings: Array<{ level: number; text: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(html)) !== null) {
    headings.push({
      level: parseInt(m[1], 10),
      text: stripHtml(m[2]).trim(),
    });
  }
  return headings;
}

function extractSections(html: string): Array<{ heading: string; content: string }> {
  const sections: Array<{ heading: string; content: string }> = [];
  const h2Regex = /<h2[^>]*>([^<]*)<\/h2>/gi;
  const parts = html.split(h2Regex);
  if (parts.length < 2) {
    const h1Match = html.match(/<h1[^>]*>([^<]*)<\/h1>/i);
    if (h1Match) {
      sections.push({ heading: stripHtml(h1Match[1]).trim(), content: html });
    }
    return sections;
  }
  for (let i = 1; i < parts.length; i += 2) {
    const heading = stripHtml(parts[i]).trim();
    const content = parts[i + 1] ?? "";
    sections.push({ heading, content });
  }
  return sections;
}

function parseTitleCount(title: string): number | null {
  const m = title.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

export interface StructuralValidationInput {
  content: string;
  articleTitle?: string;
  productCount: number;
  writerProducts?: Array<{ name: string; affiliate_url?: string }>;
  groundedProducts?: Array<{ name: string; category?: string }>;
  seoHeadings?: string[];
}

/**
 * Validate article structure before Review Agent runs.
 */
export function validateStructure(input: StructuralValidationInput): StructuralValidationResult {
  const {
    content,
    articleTitle = "",
    productCount,
    writerProducts = [],
    groundedProducts = [],
    seoHeadings = [],
  } = input;

  const issues: StructuralValidationIssue[] = [];

  const titleCount = parseTitleCount(articleTitle);
  if (titleCount != null && productCount > 0 && titleCount !== productCount) {
    issues.push({
      type: "title_count_mismatch",
      location: "seo_strategy.title",
      evidence: `Title says "${titleCount}" but product count is ${productCount}`,
      reason: "Title number must match product count",
    });
  }

  const sections = extractSections(content);
  for (const { heading, content: sectionContent } of sections) {
    const trimmed = stripHtml(sectionContent).trim();
    if (trimmed.length < 20 && !heading.toLowerCase().includes("giriş") && !heading.toLowerCase().includes("introduction")) {
      issues.push({
        type: "empty_section",
        location: "writer_output.content",
        evidence: heading || "(unnamed)",
        reason: "Section has no substantial content",
      });
    }
  }

  const hasComparisonTable = /<table[\s\S]*?<\/table>/i.test(content) || /\|.+\|/m.test(content);
  if (productCount >= 3 && !hasComparisonTable) {
    issues.push({
      type: "comparison_table_empty",
      location: "writer_output.content",
      evidence: "(no table found)",
      reason: "Roundup articles should include a comparison table",
    });
  }

  for (const p of writerProducts) {
    if (!p.affiliate_url?.trim()) {
      issues.push({
        type: "missing_affiliate_link",
        location: "writer_output.products",
        evidence: p.name,
        reason: `Product "${p.name}" has no affiliate_url`,
      });
    }
  }

  if (groundedProducts.length > 0 && writerProducts.length === 0) {
    issues.push({
      type: "missing_product_blocks",
      location: "writer_output.products",
      evidence: `${groundedProducts.length} grounded products`,
      reason: "Writer must output product blocks for each grounded product",
    });
  }

  const contentHeadings = extractHeadings(content).map((h) => h.text.toLowerCase());
  const GENERAL_ALIASES = ["general", "genel", ""];
  const GENERAL_SECTION_PATTERNS = ["giriş", "introduction", "öne çıkan", "top picks", "modeller", "reviews", "incelemeler", "genel"];

  for (const cat of [...new Set(groundedProducts.map((p) => (p.category ?? "").trim()))]) {
    const catNorm = cat.toLowerCase().trim();
    if (GENERAL_ALIASES.includes(catNorm)) {
      const found = contentHeadings.some((h) =>
        GENERAL_SECTION_PATTERNS.some((p) => h.includes(p))
      );
      if (!found) {
        issues.push({
          type: "category_no_section",
          location: "writer_output.content",
          evidence: cat || "(empty/General)",
          reason: `Category "General" requires at least one of: Giriş, Öne Çıkan, Modeller, Introduction, Top Picks, etc.`,
        });
      }
      continue;
    }
    if (!catNorm) continue;
    const found = contentHeadings.some(
      (h) => h.includes(catNorm) || catNorm.includes(h) || h.replace(/best\s+/i, "").includes(catNorm.replace(/best\s+/i, ""))
    );
    if (!found) {
      issues.push({
        type: "category_no_section",
        location: "writer_output.content",
        evidence: cat,
        reason: `Grounding category "${cat}" has no corresponding section in article`,
      });
    }
  }

  if (seoHeadings.length > 0) {
    for (const sh of seoHeadings) {
      const shNorm = sh.toLowerCase().trim();
      if (!shNorm) continue;
      const found = contentHeadings.some(
        (h) => h.includes(shNorm) || shNorm.includes(h) || h.replace(/best\s+/i, "").includes(shNorm.replace(/best\s+/i, ""))
      );
      if (!found) {
        issues.push({
          type: "seo_heading_missing",
          location: "writer_output.content",
          evidence: sh,
          reason: `SEO heading "${sh}" has no matching section in content`,
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}
