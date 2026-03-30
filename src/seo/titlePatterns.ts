/**
 * Turkish SEO title patterns - diversified, intent-aware.
 * Avoid overusing "En İyi 10 X 2026".
 */

export type TitlePatternId =
  | "year_best"
  | "tavsiyeler"
  | "satın_alma_rehberi"
  | "karşılaştırma"
  | "hangi_alınmalı"
  | "bütçe_rehberi"
  | "sessiz_öneriler"
  | "güçlü_öneriler"
  | "hesaplı_öneriler"
  | "en_iyi_count"
  | "rehber"
  | "inceleme";

export interface TitlePattern {
  id: TitlePatternId;
  template: string;
  /** Whether this pattern uses product count - only use when deterministic */
  usesCount: boolean;
  /** Whether this pattern uses year */
  usesYear: boolean;
}

/** Turkish patterns - diversified, not always "En İyi" */
export const TURKISH_TITLE_PATTERNS: TitlePattern[] = [
  { id: "year_best", template: "{year} İçin En İyi {keyword}", usesCount: false, usesYear: true },
  { id: "tavsiyeler", template: "{keyword} Tavsiyeleri {year}", usesCount: false, usesYear: true },
  { id: "satın_alma_rehberi", template: "{keyword} Satın Alma Rehberi {year}", usesCount: false, usesYear: true },
  { id: "karşılaştırma", template: "{keyword} Karşılaştırması {year}", usesCount: false, usesYear: true },
  { id: "hangi_alınmalı", template: "Hangi {keyword} Alınmalı? {year}", usesCount: false, usesYear: true },
  { id: "bütçe_rehberi", template: "Bütçeye Göre {keyword} Rehberi", usesCount: false, usesYear: false },
  { id: "sessiz_öneriler", template: "Sessiz {keyword} Önerileri {year}", usesCount: false, usesYear: true },
  { id: "güçlü_öneriler", template: "Güçlü {keyword} Önerileri {year}", usesCount: false, usesYear: true },
  { id: "hesaplı_öneriler", template: "Hesaplı {keyword} Önerileri {year}", usesCount: false, usesYear: true },
  { id: "rehber", template: "{keyword} Rehberi {year}", usesCount: false, usesYear: true },
  { id: "inceleme", template: "{keyword} İncelemesi ve Önerileri {year}", usesCount: false, usesYear: true },
  { id: "en_iyi_count", template: "En İyi {count} {keyword} {year}", usesCount: true, usesYear: true },
];

/** English patterns for non-Turkish locales */
export const ENGLISH_TITLE_PATTERNS: TitlePattern[] = [
  { id: "year_best", template: "Best {keyword} for {year}", usesCount: false, usesYear: true },
  { id: "tavsiyeler", template: "{keyword} Recommendations {year}", usesCount: false, usesYear: true },
  { id: "satın_alma_rehberi", template: "{keyword} Buying Guide {year}", usesCount: false, usesYear: true },
  { id: "karşılaştırma", template: "{keyword} Comparison {year}", usesCount: false, usesYear: true },
  { id: "hangi_alınmalı", template: "Which {keyword} to Buy? {year}", usesCount: false, usesYear: true },
  { id: "bütçe_rehberi", template: "Budget {keyword} Guide", usesCount: false, usesYear: false },
  { id: "rehber", template: "{keyword} Guide {year}", usesCount: false, usesYear: true },
  { id: "en_iyi_count", template: "Top {count} Best {keyword} {year}", usesCount: true, usesYear: true },
];

/** Patterns to avoid - too generic, overused */
export const AVOID_PATTERNS = [
  /^En İyi 10\s+/i,
  /^Top 10\s+Best\s+/i,
  /^En İyi \d+\s+[^0-9]+$/i,
];
