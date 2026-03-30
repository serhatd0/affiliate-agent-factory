/**
 * Locale Resolver: determine language, market, currency from multiple signals.
 * AI must never guess locale. All resolution is deterministic.
 *
 * Signals (priority order):
 * 1. Explicit input (force_language, force_locale)
 * 2. Final resolved URL (TLD, domain)
 * 3. URL path (e.g. /tr/, /en/)
 * 4. HTML <html lang=""> attribute
 * 5. Currency symbols in page
 * 6. Domain-based fallback
 */

import { detectSource } from "../source/sourceDetector.js";
import type { SourceInfo } from "../source/types.js";

export interface LocaleResolverInput {
  /** Final resolved URL */
  finalUrl: string;
  /** URL path (e.g. /tr/, /en/) */
  urlPath?: string;
  /** HTML content for lang attribute and currency symbols */
  html?: string;
  /** Explicit overrides - highest priority */
  force_language?: string;
  force_locale?: string;
}

const LOCALE_TO_CURRENCY: Record<string, { currency: string; market: string }> = {
  "tr-TR": { currency: "TRY", market: "Turkey" },
  "en-US": { currency: "USD", market: "United States" },
  "en-GB": { currency: "GBP", market: "United Kingdom" },
  "de-DE": { currency: "EUR", market: "Germany" },
  "fr-FR": { currency: "EUR", market: "France" },
  "it-IT": { currency: "EUR", market: "Italy" },
  "es-ES": { currency: "EUR", market: "Spain" },
};

const PATH_LOCALE_HINTS: Array<{ pattern: RegExp; language: string; locale: string }> = [
  { pattern: /^\/tr\//i, language: "tr", locale: "tr-TR" },
  { pattern: /\/tr$/i, language: "tr", locale: "tr-TR" },
  { pattern: /^\/en\//i, language: "en", locale: "en-US" },
  { pattern: /\/en$/i, language: "en", locale: "en-US" },
  { pattern: /^\/de\//i, language: "de", locale: "de-DE" },
  { pattern: /^\/fr\//i, language: "fr", locale: "fr-FR" },
];

const CURRENCY_TO_LOCALE: Record<string, { language: string; locale: string }> = {
  "₺": { language: "tr", locale: "tr-TR" },
  "TL": { language: "tr", locale: "tr-TR" },
  "TRY": { language: "tr", locale: "tr-TR" },
  "$": { language: "en", locale: "en-US" },
  "USD": { language: "en", locale: "en-US" },
  "£": { language: "en", locale: "en-GB" },
  "GBP": { language: "en", locale: "en-GB" },
  "€": { language: "de", locale: "de-DE" },
  "EUR": { language: "de", locale: "de-DE" },
};

function extractHtmlLang(html: string): string | null {
  const match = html.match(/<html[^>]*\s+lang=["']([^"']+)["']/i);
  if (match) return match[1].trim();
  const match2 = html.match(/<html[^>]*\s+lang=([^\s>]+)/i);
  if (match2) return match2[1].replace(/["']/g, "").trim();
  return null;
}

function extractCurrencyFromHtml(html: string): string | null {
  const slice = html.slice(0, 5000);
  for (const [symbol, locale] of Object.entries(CURRENCY_TO_LOCALE)) {
    if (slice.includes(symbol)) return symbol;
  }
  return null;
}

function parseLangAttribute(lang: string): { language: string; locale: string } {
  const lower = lang.toLowerCase();
  if (lower.startsWith("tr")) return { language: "tr", locale: "tr-TR" };
  if (lower.startsWith("en")) return { language: "en", locale: "en-US" };
  if (lower.startsWith("de")) return { language: "de", locale: "de-DE" };
  if (lower.startsWith("fr")) return { language: "fr", locale: "fr-FR" };
  if (lower.startsWith("it")) return { language: "it", locale: "it-IT" };
  if (lower.startsWith("es")) return { language: "es", locale: "es-ES" };
  return { language: lower.split("-")[0] || "en", locale: lower.includes("-") ? lower : "en-US" };
}

export interface LocaleResult extends SourceInfo {}

/**
 * Resolve locale deterministically. AI must never guess locale.
 */
export function resolveLocale(input: LocaleResolverInput): LocaleResult {
  const { finalUrl, urlPath, html, force_language, force_locale } = input;

  if (force_language?.trim() || force_locale?.trim()) {
    const lang = (force_language?.trim() || "en").toLowerCase();
    const localeMap: Record<string, string> = {
      tr: "tr-TR",
      en: "en-US",
      de: "de-DE",
      fr: "fr-FR",
      it: "it-IT",
      es: "es-ES",
    };
    const locale = (force_locale?.trim() || localeMap[lang] || "en-US") as string;
    const fallback = LOCALE_TO_CURRENCY[locale] ?? { currency: "USD", market: "United States" };
    const domain = (() => {
      try {
        const href = finalUrl.startsWith("http") ? finalUrl : `https://${finalUrl}`;
        return new URL(href).hostname.toLowerCase().replace(/^www\./, "");
      } catch {
        return "unknown";
      }
    })();
    return {
      platform: "unknown",
      domain,
      language: lang,
      locale: locale.includes("-") ? locale : "en-US",
      currency: fallback.currency,
      market: fallback.market,
    };
  }

  const pathToCheck = urlPath ?? (() => {
    try {
      const href = finalUrl.startsWith("http") ? finalUrl : `https://${finalUrl}`;
      return new URL(href).pathname;
    } catch {
      return "";
    }
  })();

  for (const { pattern, language, locale } of PATH_LOCALE_HINTS) {
    if (pattern.test(pathToCheck)) {
      const fallback = LOCALE_TO_CURRENCY[locale] ?? { currency: "USD", market: "United States" };
      const domain = (() => {
        try {
          const href = finalUrl.startsWith("http") ? finalUrl : `https://${finalUrl}`;
          return new URL(href).hostname.toLowerCase().replace(/^www\./, "");
        } catch {
          return "unknown";
        }
      })();
      return {
        platform: "unknown",
        domain,
        language,
        locale,
        currency: fallback.currency,
        market: fallback.market,
      };
    }
  }

  if (html) {
    const htmlLang = extractHtmlLang(html);
    if (htmlLang) {
      const { language, locale } = parseLangAttribute(htmlLang);
      const fallback = LOCALE_TO_CURRENCY[locale] ?? { currency: "USD", market: "United States" };
      const domain = (() => {
        try {
          const href = finalUrl.startsWith("http") ? finalUrl : `https://${finalUrl}`;
          return new URL(href).hostname.toLowerCase().replace(/^www\./, "");
        } catch {
          return "unknown";
        }
      })();
      return {
        platform: "unknown",
        domain,
        language,
        locale,
        currency: fallback.currency,
        market: fallback.market,
      };
    }

    const currencySymbol = extractCurrencyFromHtml(html);
    if (currencySymbol) {
      const hint = CURRENCY_TO_LOCALE[currencySymbol];
      if (hint) {
        const fallback = LOCALE_TO_CURRENCY[hint.locale] ?? { currency: "USD", market: "United States" };
        const domain = (() => {
          try {
            const href = finalUrl.startsWith("http") ? finalUrl : `https://${finalUrl}`;
            return new URL(href).hostname.toLowerCase().replace(/^www\./, "");
          } catch {
            return "unknown";
          }
        })();
        return {
          platform: "unknown",
          domain,
          language: hint.language,
          locale: hint.locale,
          currency: fallback.currency,
          market: fallback.market,
        };
      }
    }
  }

  const domainInfo = detectSource(finalUrl);
  return domainInfo;
}
