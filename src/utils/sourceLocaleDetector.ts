/**
 * Source locale detector: inspects input URL domain and returns language, locale, currency, market.
 * Uses source-detector for platform rules. Supports manual override via force_language and force_locale.
 */

import { detectSource } from "../source/sourceDetector.js";

export interface LocaleConfig {
  language: string;
  locale: string;
  currency: string;
  market: string;
  source_domain: string;
}

/** Default when domain is unknown. */
const DEFAULT_CONFIG: Omit<LocaleConfig, "source_domain"> = {
  language: "en",
  locale: "en-US",
  currency: "USD",
  market: "United States",
};

/** Locale -> currency/market for override. Used when force_language/force_locale are set. */
const LOCALE_TO_CURRENCY: Record<string, { currency: string; market: string }> = {
  "tr-TR": { currency: "TRY", market: "Turkey" },
  "en-US": { currency: "USD", market: "United States" },
  "en-GB": { currency: "GBP", market: "United Kingdom" },
  "de-DE": { currency: "EUR", market: "Germany" },
  "fr-FR": { currency: "EUR", market: "France" },
  "it-IT": { currency: "EUR", market: "Italy" },
  "es-ES": { currency: "EUR", market: "Spain" },
};

export interface DetectSourceLocaleInput {
  source_url?: string;
  force_language?: string;
  force_locale?: string;
}

function extractHostname(urlOrDomain: string): string | null {
  const trimmed = urlOrDomain.trim();
  if (!trimmed) return null;
  try {
    let href = trimmed;
    if (!/^https?:\/\//i.test(href)) {
      href = `https://${href}`;
    }
    const parsed = new URL(href);
    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * Detects locale config from source URL domain.
 * Uses source-detector for known platforms. Supports force_language and force_locale overrides.
 * Unknown domains default to en-US unless overridden.
 */
export function detectSourceLocale(input: DetectSourceLocaleInput): LocaleConfig {
  const { source_url, force_language, force_locale } = input;

  let base: Omit<LocaleConfig, "source_domain">;
  let source_domain = "unknown";

  if (force_language?.trim() || force_locale?.trim()) {
    const lang = (force_language?.trim() || "en").toLowerCase();
    const localeMap: Record<string, string> = { tr: "tr-TR", en: "en-US", de: "de-DE", fr: "fr-FR", it: "it-IT", es: "es-ES" };
    const locale = (force_locale?.trim() || localeMap[lang] || "en-US") as string;
    const fallback = LOCALE_TO_CURRENCY[locale] ?? { currency: "USD", market: "United States" };
    base = {
      language: lang,
      locale: locale.includes("-") ? locale : "en-US",
      currency: fallback.currency,
      market: fallback.market,
    };
    if (source_url?.trim()) {
      const host = extractHostname(source_url);
      if (host) source_domain = host;
    }
    return { ...base, source_domain };
  }

  if (source_url?.trim()) {
    const href = source_url.startsWith("http") ? source_url : `https://${source_url}`;
    const info = detectSource(href);
    source_domain = info.domain;
    if (info.platform !== "unknown") {
      return {
        language: info.language,
        locale: info.locale,
        currency: info.currency,
        market: info.market,
        source_domain: info.domain,
      };
    }
  }

  return {
    ...DEFAULT_CONFIG,
    source_domain,
  };
}
