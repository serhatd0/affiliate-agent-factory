/**
 * Validates that generated article content matches the expected locale language.
 * Uses heuristics (character frequency, common words) to detect content language.
 */

/** Turkish-specific chars (lowercase). */
const TR_CHARS = /[ğüşıöç]/gi;

/** German-specific chars. */
const DE_CHARS = /[äöüß]/gi;

/** Sample size for detection. */
const SAMPLE_LEN = 3000;

/** Minimum ratio of language-specific chars in sample to consider it that language. */
const THRESHOLD = 0.008;

export interface LanguageValidationResult {
  valid: boolean;
  expected: string;
  detected: string;
  reason?: string;
}

/**
 * Heuristic detection of content language from a text sample.
 * Returns ISO 639-1 language code: "tr", "de", "en", etc.
 */
export function detectContentLanguage(content: string): string {
  if (!content || content.length < 100) return "en";

  const sample = content.slice(0, SAMPLE_LEN);
  const trCount = (sample.match(TR_CHARS) || []).length;
  const deCount = (sample.match(DE_CHARS) || []).length;

  if (trCount / sample.length >= THRESHOLD) return "tr";
  if (deCount / sample.length >= THRESHOLD) return "de";

  return "en";
}

/**
 * Validates that content language matches expected locale language.
 * Blocks publishing if mismatch.
 */
export function validateContentLanguage(
  content: string,
  expectedLanguage: string
): LanguageValidationResult {
  const detected = detectContentLanguage(content);
  const expected = expectedLanguage.toLowerCase().slice(0, 2);

  const reason =
    detected === expected
      ? undefined
      : `Content language (${detected}) does not match source locale (${expected}). Article must be written in the detected source language.`;
  return {
    valid: detected === expected,
    expected,
    detected,
    reason,
  };
}
