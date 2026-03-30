/**
 * Title diversity guard - detect repetitive patterns, block overused "En İyi 10".
 * Deterministic - no AI.
 */

import { AVOID_PATTERNS } from "../seo/titlePatterns.js";

export interface TitleDiversityResult {
  allowed: boolean;
  reason?: string;
  pattern?: string;
}

const EN_İYİ_10_REGEX = /^En İyi 10\s+/i;
const TOP_10_BEST_REGEX = /^Top 10\s+Best\s+/i;

/**
 * Check if title passes diversity guard.
 * Blocks overused "En İyi 10" and "Top 10 Best" patterns.
 */
export function checkTitleDiversity(title: string): TitleDiversityResult {
  const trimmed = title.trim();
  if (!trimmed) {
    return { allowed: false, reason: "Title is empty" };
  }

  for (const pattern of AVOID_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        allowed: false,
        reason: "Overused title pattern - diversify (avoid En İyi 10 / Top 10 Best)",
        pattern: pattern.toString(),
      };
    }
  }

  if (EN_İYİ_10_REGEX.test(trimmed)) {
    return {
      allowed: false,
      reason: "Overused 'En İyi 10' pattern - use tavsiyeler, rehber, karşılaştırma instead",
    };
  }

  if (TOP_10_BEST_REGEX.test(trimmed)) {
    return {
      allowed: false,
      reason: "Overused 'Top 10 Best' pattern - use recommendations, guide, comparison instead",
    };
  }

  const enIyiMatches = trimmed.match(/en\s+iyi/gi);
  if (enIyiMatches && enIyiMatches.length > 1) {
    return {
      allowed: false,
      reason: "Repetitive 'en iyi' in title - diversify phrasing",
    };
  }

  return { allowed: true };
}
