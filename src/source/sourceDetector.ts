/**
 * Source detector: identify platform/domain, market, language, locale, currency.
 */

import type { SourceInfo } from "./types.js";

export interface PlatformConfig {
  platform: string;
  language: string;
  locale: string;
  currency: string;
  market: string;
}

const DOMAIN_RULES: Array<{
  pattern: RegExp;
  config: PlatformConfig;
}> = [
  { pattern: /^hepsiburada\.com$/i, config: { platform: "hepsiburada", language: "tr", locale: "tr-TR", currency: "TRY", market: "Turkey" } },
  { pattern: /^app\.hb\.biz$/i, config: { platform: "hepsiburada", language: "tr", locale: "tr-TR", currency: "TRY", market: "Turkey" } },
  { pattern: /^trendyol\.com$/i, config: { platform: "trendyol", language: "tr", locale: "tr-TR", currency: "TRY", market: "Turkey" } },
  { pattern: /^n11\.com$/i, config: { platform: "n11", language: "tr", locale: "tr-TR", currency: "TRY", market: "Turkey" } },
  { pattern: /^amazon\.com$/i, config: { platform: "amazon", language: "en", locale: "en-US", currency: "USD", market: "United States" } },
  { pattern: /^amazon\.co\.uk$/i, config: { platform: "amazon", language: "en", locale: "en-GB", currency: "GBP", market: "United Kingdom" } },
  { pattern: /^amazon\.de$/i, config: { platform: "amazon", language: "de", locale: "de-DE", currency: "EUR", market: "Germany" } },
  { pattern: /^amazon\.fr$/i, config: { platform: "amazon", language: "fr", locale: "fr-FR", currency: "EUR", market: "France" } },
  { pattern: /^amazon\.it$/i, config: { platform: "amazon", language: "it", locale: "it-IT", currency: "EUR", market: "Italy" } },
  { pattern: /^amazon\.es$/i, config: { platform: "amazon", language: "es", locale: "es-ES", currency: "EUR", market: "Spain" } },
  { pattern: /^amazon\.com\.tr$/i, config: { platform: "amazon", language: "tr", locale: "tr-TR", currency: "TRY", market: "Turkey" } },
];

const DEFAULT_CONFIG: PlatformConfig = {
  platform: "unknown",
  language: "en",
  locale: "en-US",
  currency: "USD",
  market: "United States",
};

function extractHostname(url: string): string {
  const href = url.startsWith("http") ? url : `https://${url}`;
  return new URL(href).hostname.toLowerCase().replace(/^www\./, "");
}

/**
 * Detect platform and locale from URL.
 */
export function detectSource(url: string): SourceInfo {
  const domain = extractHostname(url);

  for (const { pattern, config } of DOMAIN_RULES) {
    if (pattern.test(domain)) {
      return {
        platform: config.platform,
        domain,
        language: config.language,
        locale: config.locale,
        currency: config.currency,
        market: config.market,
      };
    }
  }

  return {
    ...DEFAULT_CONFIG,
    domain,
  };
}
