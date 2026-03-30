/**
 * Turkish content rules: heading mappings, forbidden phrases, CTA text.
 */

/** English headings that are FORBIDDEN when article language is Turkish */
export const FORBIDDEN_ENGLISH_HEADINGS = [
  "Who Should Buy What",
  "Avoid These Mistakes",
  "How We Chose",
  "Conclusion",
];

/** Turkish equivalents for the forbidden English headings */
export const TURKISH_HEADING_EQUIVALENTS: Record<string, string> = {
  "Who Should Buy What": "Kim Hangi Modeli Almalı",
  "Avoid These Mistakes": "Satın Alırken Yapılan Hatalar",
  "How We Chose": "Bu Modelleri Nasıl Seçtik",
  Conclusion: "Sonuç",
};

/** Forbidden phrases - claim first-hand testing */
export const FORBIDDEN_PHRASES = [
  "denediğimiz",
  "test ettiğimiz",
  "denedik",
  "test ettik",
  "we tested",
  "we tried",
  "hands-on testing",
  "lab tested",
];

/** Allowed alternatives for evaluation language */
export const ALLOWED_PHRASES = [
  "incelediğimiz",
  "değerlendirdiğimiz",
  "karşılaştırdığımız",
  "we considered",
  "based on",
  "according to",
];

/** Turkish CTA for affiliate link under each product */
export const TURKISH_PRODUCT_CTA = "👉 Ürünü İncele";

/** English CTA fallback */
export const ENGLISH_PRODUCT_CTA = "👉 Check Price";
