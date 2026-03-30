/**
 * Title scoring before publish.
 * Relevance, naturalness, duplication, clickability.
 */

import { AVOID_PATTERNS } from "./titlePatterns.js";

export interface TitleScore {
  relevance: number;
  naturalness: number;
  duplication: number;
  clickability: number;
  total: number;
  issues: string[];
}

const EN_İYİ_REGEX = /en\s+iyi/gi;
const KEYWORD_STUFF_REGEX = /\b(\w+)\b.*\b\1\b/gi;

export function scoreTitle(
  title: string,
  keyword: string,
  productCount?: number
): TitleScore {
  const issues: string[] = [];
  let relevance = 100;
  let naturalness = 100;
  let duplication = 100;
  let clickability = 100;

  const len = title.length;
  const keywordLower = keyword.toLowerCase();
  const titleLower = title.toLowerCase();

  if (len < 45) {
    issues.push("Title too short (prefer 45-65 chars)");
    clickability -= 15;
  } else if (len > 70) {
    issues.push("Title too long (prefer 45-65 chars)");
    clickability -= 10;
  }

  if (!titleLower.includes(keywordLower.split(" ")[0])) {
    issues.push("Primary keyword not in title");
    relevance -= 30;
  }

  const enIyiCount = (title.match(EN_İYİ_REGEX) ?? []).length;
  if (enIyiCount > 1) {
    issues.push("Repetitive 'en iyi' phrasing");
    naturalness -= 25;
  }

  for (const avoid of AVOID_PATTERNS) {
    if (avoid.test(title)) {
      issues.push("Overused generic pattern (En İyi 10...)");
      duplication -= 40;
      break;
    }
  }

  const hasNumber = /\d+/.test(title);
  if (hasNumber && productCount != null) {
    const match = title.match(/(\d+)/);
    const n = match ? parseInt(match[1], 10) : null;
    if (n != null && productCount > 0 && n !== productCount) {
      issues.push(`Title says ${n} but article has ${productCount} products`);
      relevance -= 35;
    }
  }

  relevance = Math.max(0, relevance);
  naturalness = Math.max(0, naturalness);
  duplication = Math.max(0, duplication);
  clickability = Math.max(0, clickability);

  const total = (relevance + naturalness + duplication + clickability) / 4;

  return {
    relevance,
    naturalness,
    duplication,
    clickability,
    total,
    issues,
  };
}

export function shouldRegenerateTitle(score: TitleScore): boolean {
  if (score.total < 60) return true;
  if (score.duplication < 70) return true;
  if (score.issues.some((i) => i.includes("En İyi 10"))) return true;
  return false;
}
