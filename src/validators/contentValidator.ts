/**
 * Deterministic content validation: duplicate headings, product coverage,
 * Turkish heading consistency, forbidden phrases.
 */

import {
  FORBIDDEN_ENGLISH_HEADINGS,
  FORBIDDEN_PHRASES,
  TURKISH_HEADING_EQUIVALENTS,
} from "./turkishContentRules.js";

export interface ContentValidationIssue {
  type: string;
  location: string;
  evidence: string;
  reason: string;
}

export interface ContentValidationResult {
  valid: boolean;
  issues: ContentValidationIssue[];
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeHeadingForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function headingsMatchForDuplicate(a: string, b: string): boolean {
  const na = normalizeHeadingForCompare(a);
  const nb = normalizeHeadingForCompare(b);
  if (na === nb) return true;
  if (na.length < 5 || nb.length < 5) return false;
  const naWords = na.split(/\s+/).filter((w) => w.length > 1);
  const nbWords = nb.split(/\s+/).filter((w) => w.length > 1);
  const overlap = naWords.filter((w) => nbWords.includes(w)).length;
  return overlap >= Math.min(naWords.length, nbWords.length) * 0.85;
}

function extractHeadings(html: string): string[] {
  const headingRegex = /<h[1-6][^>]*>([^<]+)<\/h[1-6]>/gi;
  const headings: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = headingRegex.exec(html)) !== null) {
    headings.push(stripHtml(m[1]).trim().toLowerCase());
  }
  return headings;
}

function findH1SectionDuplicates(html: string, articleTitle?: string | null): ContentValidationIssue[] {
  const h1Match = html.match(/<h1[^>]*>([^<]*)<\/h1>/i);
  const h1Text = articleTitle ?? (h1Match ? stripHtml(h1Match[1]).trim() : null);
  if (!h1Text) return [];

  const sectionRegex = /<(h[2-6])[^>]*>([^<]*)<\/\1>/gi;
  const issues: ContentValidationIssue[] = [];
  let m: RegExpExecArray | null;
  while ((m = sectionRegex.exec(html)) !== null) {
    const innerText = stripHtml(m[2]).trim();
    if (headingsMatchForDuplicate(innerText, h1Text)) {
      issues.push({
        type: "h1_section_duplicate",
        location: "writer_output.content",
        evidence: innerText,
        reason: `Section heading "${innerText}" duplicates the H1/article title. Use a distinct heading (e.g. "Our Top Picks", "Detailed Reviews").`,
      });
    }
  }
  return issues;
}

function findH1Issues(html: string): ContentValidationIssue[] {
  const h1Regex = /<h1[^>]*>([^<]*)<\/h1>/gi;
  const h1Matches: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = h1Regex.exec(html)) !== null) {
    h1Matches.push(stripHtml(m[1]).trim());
  }
  const issues: ContentValidationIssue[] = [];
  if (h1Matches.length === 0) {
    issues.push({
      type: "missing_h1",
      location: "writer_output.content",
      evidence: "(no H1 found)",
      reason: "Article body must have exactly one H1 at the start",
    });
  } else if (h1Matches.length > 1) {
    issues.push({
      type: "multiple_h1",
      location: "writer_output.content",
      evidence: h1Matches.join("; "),
      reason: `Article has ${h1Matches.length} H1 headings; must have exactly one`,
    });
  } else {
    const trimmed = html.trim();
    const firstH1 = trimmed.search(/<h1/i);
    if (firstH1 !== -1 && firstH1 > 0) {
      const beforeH1 = trimmed.slice(0, firstH1).replace(/^\s+|\s+$/g, "").replace(/<!--[\s\S]*?-->/g, "");
      if (beforeH1.length > 10) {
        issues.push({
          type: "h1_not_at_start",
          location: "writer_output.content",
          evidence: `Content before first H1: "${beforeH1.slice(0, 80)}..."`,
          reason: "Article must start with exactly one H1; no substantial content before it",
        });
      }
    }
  }
  return issues;
}

function findDuplicateHeadings(html: string): ContentValidationIssue[] {
  const headings = extractHeadings(html);
  const seen = new Map<string, number[]>();
  headings.forEach((h, i) => {
    if (!seen.has(h)) seen.set(h, []);
    seen.get(h)!.push(i + 1);
  });
  const issues: ContentValidationIssue[] = [];
  for (const [heading, indices] of seen) {
    if (indices.length > 1) {
      issues.push({
        type: "duplicate_heading",
        location: "writer_output.content",
        evidence: heading,
        reason: `Heading "${heading}" appears ${indices.length} times (positions ${indices.join(", ")})`,
      });
    }
  }
  return issues;
}

function normalizeProductName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function productNameInContent(content: string, productName: string): boolean {
  const normalized = normalizeProductName(productName);
  const contentLower = content.toLowerCase();
  const plainMatch = contentLower.includes(normalized);
  if (plainMatch) return true;
  const coreName = normalized.replace(/\s*(m1|m2|m3|2020|2021|2022|2023|2024)\s*/gi, " ").trim();
  if (coreName.length >= 5 && contentLower.includes(coreName)) return true;
  const words = coreName.split(/\s+/).filter((w) => w.length > 2);
  const matchCount = words.filter((w) => contentLower.includes(w)).length;
  return matchCount >= Math.min(2, words.length);
}

function findUncoveredProducts(
  content: string,
  products: Array<{ name: string }>
): ContentValidationIssue[] {
  const issues: ContentValidationIssue[] = [];
  const textContent = stripHtml(content);
  for (const product of products) {
    if (!productNameInContent(textContent, product.name)) {
      issues.push({
        type: "product_not_covered",
        location: "writer_output.content",
        evidence: product.name,
        reason: `Product "${product.name}" is listed in products but not meaningfully covered in article body`,
      });
    }
  }
  return issues;
}

interface GroundedProduct {
  name: string;
  category?: string;
  verified?: boolean;
}

function findUngroundedProducts(
  writerProducts: Array<{ name: string }>,
  groundedProducts: GroundedProduct[]
): ContentValidationIssue[] {
  const groundedNames = new Set(
    groundedProducts.map((p) => normalizeProductName(p.name))
  );
  const issues: ContentValidationIssue[] = [];
  for (const p of writerProducts) {
    const normalized = normalizeProductName(p.name);
    const coreName = normalized.replace(/\s*(m1|m2|m3|2020|2021|2022|2023|2024)\s*/gi, " ").trim();
    const found = [...groundedNames].some(
      (g) => g.includes(coreName) || coreName.includes(g) || g === normalized
    );
    if (!found) {
      issues.push({
        type: "product_not_grounded",
        location: "writer_output.products",
        evidence: p.name,
        reason: `Product "${p.name}" is not in the validated product_candidates list`,
      });
    }
  }
  return issues;
}

function findWriterUsedUnverifiedProduct(
  writerProducts: Array<{ name: string }>,
  groundedProducts: GroundedProduct[]
): ContentValidationIssue[] {
  const groundedMap = new Map<string, GroundedProduct>();
  for (const p of groundedProducts) {
    groundedMap.set(normalizeProductName(p.name), p);
  }
  const issues: ContentValidationIssue[] = [];
  for (const wp of writerProducts) {
    const normalized = normalizeProductName(wp.name);
    const coreName = normalized.replace(/\s*(m1|m2|m3|2020|2021|2022|2023|2024)\s*/gi, " ").trim();
    const match = [...groundedMap.entries()].find(
      ([g]) => g.includes(coreName) || coreName.includes(g) || g === normalized
    );
    if (match && match[1].verified === false) {
      issues.push({
        type: "product_unverified",
        location: "writer_output.products",
        evidence: wp.name,
        reason: `Product "${wp.name}" is in grounding but verified: false. Use only verified products.`,
      });
    }
  }
  return issues;
}

function findGroundingProductsNotInArticle(
  content: string,
  groundedProducts: GroundedProduct[]
): ContentValidationIssue[] {
  const verified = groundedProducts.filter((p) => p.verified !== false);
  const textContent = stripHtml(content);
  const missing: string[] = [];
  for (const p of verified) {
    if (!productNameInContent(textContent, p.name)) {
      missing.push(p.name);
    }
  }
  if (missing.length > 0) {
    return [
      {
        type: "grounding_product_not_in_article",
        location: "writer_output.content",
        evidence: missing.join("; "),
        reason: `${missing.length} verified grounding product(s) not covered in article: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? "..." : ""}`,
      },
    ];
  }
  return [];
}

function findForbiddenEnglishHeadings(
  content: string,
  language: string
): ContentValidationIssue[] {
  if (language !== "tr") return [];

  const textContent = stripHtml(content).toLowerCase();
  const issues: ContentValidationIssue[] = [];

  for (const forbidden of FORBIDDEN_ENGLISH_HEADINGS) {
    const forbiddenLower = forbidden.toLowerCase();
    if (textContent.includes(forbiddenLower)) {
      const turkishEquivalent = TURKISH_HEADING_EQUIVALENTS[forbidden];
      issues.push({
        type: "forbidden_english_heading",
        location: "writer_output.content",
        evidence: forbidden,
        reason: `Turkish content must not use English heading "${forbidden}". Use "${turkishEquivalent}" instead.`,
      });
    }
  }
  return issues;
}

function findForbiddenPhrases(content: string): ContentValidationIssue[] {
  const textLower = content.toLowerCase();
  const issues: ContentValidationIssue[] = [];

  for (const phrase of FORBIDDEN_PHRASES) {
    if (textLower.includes(phrase.toLowerCase())) {
      issues.push({
        type: "forbidden_phrase",
        location: "writer_output.content",
        evidence: phrase,
        reason: `Do not claim first-hand testing. Replace "${phrase}" with "incelediğimiz", "değerlendirdiğimiz", or "karşılaştırdığımız".`,
      });
    }
  }
  return issues;
}

const GENERAL_ALIASES = ["general", "genel", ""];
const GENERAL_SECTION_PATTERNS = ["giriş", "introduction", "öne çıkan", "top picks", "modeller", "reviews", "incelemeler", "genel"];

function findMissingCategories(
  content: string,
  groundedProducts: GroundedProduct[]
): ContentValidationIssue[] {
  const categories = [...new Set(groundedProducts.map((p) => (p.category ?? "").trim()))];
  const headings = extractHeadings(content).map((h) => h.toLowerCase());
  const issues: ContentValidationIssue[] = [];
  for (const cat of categories) {
    const catNorm = cat.toLowerCase().trim();
    if (GENERAL_ALIASES.includes(catNorm)) {
      const found = headings.some((h) =>
        GENERAL_SECTION_PATTERNS.some((p) => h.includes(p))
      );
      if (!found) {
        issues.push({
          type: "category_not_covered",
          location: "writer_output.content",
          evidence: cat || "(empty/General)",
          reason: `Category "General" requires at least one of: Giriş, Öne Çıkan, Modeller, Introduction, Top Picks, etc.`,
        });
      }
      continue;
    }
    if (!catNorm) continue;
    const found = headings.some(
      (h) => h.includes(catNorm) || catNorm.includes(h) || h.replace(/best\s+/i, "").includes(catNorm.replace(/best\s+/i, ""))
    );
    if (!found) {
      issues.push({
        type: "category_not_covered",
        location: "writer_output.content",
        evidence: cat,
        reason: `Category "${cat}" from grounding has no corresponding section in article`,
      });
    }
  }
  return issues;
}

export function validateContent(
  content: string,
  products: Array<{ name: string }>,
  groundedProducts?: GroundedProduct[],
  articleTitle?: string | null,
  language?: string
): ContentValidationResult {
  const issues: ContentValidationIssue[] = [];
  issues.push(...findH1Issues(content));
  issues.push(...findH1SectionDuplicates(content, articleTitle));
  issues.push(...findDuplicateHeadings(content));
  issues.push(...findUncoveredProducts(content, products));
  issues.push(...findForbiddenPhrases(content));
  if (language) {
    issues.push(...findForbiddenEnglishHeadings(content, language));
  }
  if (groundedProducts && groundedProducts.length > 0) {
    issues.push(...findUngroundedProducts(products, groundedProducts));
    issues.push(...findWriterUsedUnverifiedProduct(products, groundedProducts));
    issues.push(...findGroundingProductsNotInArticle(content, groundedProducts));
    issues.push(...findMissingCategories(content, groundedProducts));
  }
  return {
    valid: issues.length === 0,
    issues,
  };
}
