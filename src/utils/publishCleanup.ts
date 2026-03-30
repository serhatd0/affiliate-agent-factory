/**
 * Publisher cleanup: sanitize HTML, normalize heading hierarchy, remove empty nodes.
 * Runs before final output.
 */

import { cleanupHtml } from "./htmlCleanup.js";

export function sanitizePublisherOutput(pub: Record<string, unknown>): Record<string, unknown> {
  const result = { ...pub };

  const html = result.html as string | undefined;
  if (html) {
    result.html = cleanupHtml(html);
  }

  const finalContent = result.finalContent as string | undefined;
  if (finalContent) {
    result.finalContent = cleanupHtml(finalContent);
  }

  return result;
}
