/**
 * Resolver layer: URL resolution, initial fetch, locale resolution.
 * Deterministic - no AI.
 */

export { resolveShortUrl } from "./resolveShortUrl.js";
export { initialFetch } from "./initialFetcher.js";
export { resolveLocale } from "./localeResolver.js";
export type { LocaleResolverInput, LocaleResult } from "./localeResolver.js";
export { detectMarketplace } from "./detectMarketplace.js";
