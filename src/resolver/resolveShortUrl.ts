/**
 * URL Resolver: resolve short links, detect final URL, classify link type.
 * Deterministic only - no AI.
 */

import { resolveSourceUrl } from "../source/sourceResolver.js";
import type { ResolvedUrl } from "../source/types.js";

export async function resolveShortUrl(url: string): Promise<ResolvedUrl> {
  return resolveSourceUrl(url, { followRedirects: true });
}
