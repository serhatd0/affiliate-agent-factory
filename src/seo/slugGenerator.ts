/**
 * Slug generation - independent from title.
 * Turkish character normalization, stop word removal, clean output.
 */

const TURKISH_MAP: Record<string, string> = {
  ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u",
  Ç: "c", Ğ: "g", İ: "i", I: "i", Ö: "o", Ş: "s", Ü: "u",
};

const TURKISH_STOP_WORDS = new Set([
  "en", "iyi", "bir", "bu", "ve", "ile", "için", "da", "de", "ta", "te",
  "mi", "mu", "mı", "mü", "ne", "na", "ni", "nu", "nü",
  "olan", "olarak", "gibi", "kadar", "daha", "çok", "az",
  "the", "a", "an", "and", "or", "but", "in", "on", "at", "for", "to",
]);

/** Slug patterns for Turkish - avoid repeating "en-iyi" */
export const TURKISH_SLUG_PATTERNS = [
  "{keyword}-tavsiyeleri-{year}",
  "{keyword}-onerileri-{year}",
  "{keyword}-rehberi-{year}",
  "hangi-{keyword}-alinmali-{year}",
  "{keyword}-karsilastirmasi-{year}",
  "{keyword}-satin-alma-rehberi-{year}",
  "{keyword}-incelemesi-{year}",
  "butceye-gore-{keyword}-{year}",
];

function normalizeTurkishChar(c: string): string {
  return TURKISH_MAP[c] ?? c.toLowerCase();
}

function toSlugBase(s: string): string {
  return s
    .split("")
    .map((c) => normalizeTurkishChar(c))
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Extract keyword core from full keyword (remove "en iyi", numbers, year) */
export function extractKeywordCore(keyword: string): string {
  let core = keyword
    .replace(/\b(en\s+iyi|best|top)\s+\d*\s*/gi, "")
    .replace(/\s*\d{4}\s*$/, "")
    .replace(/\s+\d+\s*$/, "")
    .trim();
  return core || keyword;
}

/** Generate slug from keyword - independent from title */
export function generateSlug(
  keyword: string,
  year: string,
  patternIndex?: number
): string {
  const core = extractKeywordCore(keyword);
  const slugCore = toSlugBase(core);

  const patterns = TURKISH_SLUG_PATTERNS;
  const idx = patternIndex ?? Math.floor(Math.random() * patterns.length) % patterns.length;
  const pattern = patterns[idx];

  const slug = pattern
    .replace("{keyword}", slugCore)
    .replace("{year}", year)
    .replace(/\s+/g, "-")
    .toLowerCase();

  return toSlugBase(slug);
}
