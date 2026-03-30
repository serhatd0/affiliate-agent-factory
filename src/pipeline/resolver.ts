/**
 * Resolver stage: resolve short links, classify URL type.
 * Deterministic - no AI.
 */

import { resolveSourceUrl } from "../source/sourceResolver.js";
import type { ResolvedUrl } from "../source/types.js";

export async function resolve(url: string): Promise<ResolvedUrl> {
  return resolveSourceUrl(url, { followRedirects: true });
}
