/**
 * Detect marketplace/platform from domain.
 * Deterministic - no AI.
 */

import { detectSource } from "../source/sourceDetector.js";
import type { SourceInfo } from "../source/types.js";

export function detectMarketplace(url: string): SourceInfo {
  return detectSource(url);
}
