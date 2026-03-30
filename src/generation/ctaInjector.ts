/**
 * CTA Injector: add locale-specific CTA under each product block.
 * Deterministic - no AI.
 */

import { TURKISH_PRODUCT_CTA, ENGLISH_PRODUCT_CTA } from "../validators/turkishContentRules.js";

export interface CtaInjectorInput {
  content: string;
  products: Array<{ name: string; affiliate_url?: string }>;
  language: string;
}

export interface CtaInjectorOutput {
  content: string;
  injectedCount: number;
}

const TURKISH_CTA_ALT = "👉 Fiyatı Gör";
const ENGLISH_CTA_ALT = "👉 Buy Now";

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Inject locale-specific CTA link under each product block.
 * Finds product name in headings (h2/h3) and adds CTA before next same-level or higher heading.
 */
export function injectCtas(input: CtaInjectorInput): CtaInjectorOutput {
  const { content, products, language } = input;
  const ctaText = language === "tr" ? TURKISH_PRODUCT_CTA : ENGLISH_PRODUCT_CTA;
  const ctaAlt = language === "tr" ? TURKISH_CTA_ALT : ENGLISH_CTA_ALT;
  let result = content;
  let injectedCount = 0;

  for (const product of products) {
    const name = product.name.trim();
    const url = product.affiliate_url?.trim();
    if (!name || !url) continue;

    const escapedName = escapeRegex(name);
    const headingRegex = new RegExp(
      `(<h([2-4])[^>]*>\\s*[^<]*${escapedName}[^<]*</h\\2>)([\\s\\S]*?)(?=<h[1-4]|$)`,
      "i"
    );

    const ctaHtml = `\n<p><a href="${url}">${ctaText}</a> · <a href="${url}">${ctaAlt}</a></p>\n`;
    const alreadyHasCta = new RegExp(escapeRegex(ctaText), "i");

    result = result.replace(headingRegex, (match, heading, _level, section) => {
      if (alreadyHasCta.test(section)) return match;
      injectedCount++;
      return heading + section + ctaHtml;
    });
  }

  return { content: result, injectedCount };
}
