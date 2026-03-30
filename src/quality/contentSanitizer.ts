/**
 * Content Sanitizer: remove template artifacts, wrong-language headings.
 * Deterministic - no AI.
 */

import {
  FORBIDDEN_ENGLISH_HEADINGS,
  TURKISH_HEADING_EQUIVALENTS,
} from "../validators/turkishContentRules.js";

export interface ContentSanitizerInput {
  content: string;
  language: string;
}

export interface ContentSanitizerOutput {
  content: string;
  replacements: Array<{ from: string; to: string }>;
}

const TEMPLATE_ARTIFACTS: Array<{ en: string; tr: string }> = [
  { en: "Who Should Buy What", tr: "Kim Hangi Modeli Almalı" },
  { en: "How We Chose", tr: "Bu Modelleri Nasıl Seçtik" },
  { en: "Avoid These Mistakes When Buying a Student Laptop", tr: "Satın Alırken Yapılan Hatalar" },
  { en: "Avoid These Mistakes", tr: "Satın Alırken Yapılan Hatalar" },
  { en: "How We Chose These", tr: "Bu Modelleri Nasıl Seçtik" },
  { en: "Who Should Buy", tr: "Kim Hangi Modeli Almalı" },
];

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function sanitizeContent(input: ContentSanitizerInput): ContentSanitizerOutput {
  let content = input.content;
  const replacements: Array<{ from: string; to: string }> = [];

  if (input.language === "tr") {
    for (const forbidden of FORBIDDEN_ENGLISH_HEADINGS) {
      const equivalent = TURKISH_HEADING_EQUIVALENTS[forbidden];
      if (!equivalent) continue;
      const headingRegex = new RegExp(
        `<h([1-6])[^>]*>\\s*${escapeRegex(forbidden)}\\s*</h\\1>`,
        "gi"
      );
      const newContent = content.replace(headingRegex, (match) => {
        const levelMatch = match.match(/<h([1-6])/i);
        const level = levelMatch ? levelMatch[1] : "2";
        replacements.push({ from: forbidden, to: equivalent });
        return `<h${level}>${equivalent}</h${level}>`;
      });
      if (newContent !== content) content = newContent;
    }

    for (const { en: artifact, tr: equivalent } of TEMPLATE_ARTIFACTS) {
      const regex = new RegExp(
        `<h([1-6])[^>]*>\\s*${escapeRegex(artifact)}[^<]*</h\\1>`,
        "gi"
      );
      const newContent = content.replace(regex, (match) => {
        const levelMatch = match.match(/<h([1-6])/i);
        const level = levelMatch ? levelMatch[1] : "2";
        replacements.push({ from: artifact, to: equivalent });
        return `<h${level}>${equivalent}</h${level}>`;
      });
      if (newContent !== content) content = newContent;
    }
  }

  content = content.replace(/<h([1-6])[^>]*>\s*<\/h\1>/gi, "");

  content = content.replace(/\n\s*\n\s*\n/g, "\n\n");

  return { content, replacements };
}
