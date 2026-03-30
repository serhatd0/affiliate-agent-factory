/**
 * Convex HTTP client for Node.js (worker, scripts).
 * Uses CONVEX_URL or NEXT_PUBLIC_CONVEX_URL from env.
 */

import { ConvexHttpClient } from "convex/browser";

const url =
  process.env.CONVEX_URL ||
  process.env.NEXT_PUBLIC_CONVEX_URL ||
  "";

let client: ConvexHttpClient | null = null;

export function getConvexClient(): ConvexHttpClient {
  if (!client) {
    if (!url) {
      throw new Error(
        "CONVEX_URL or NEXT_PUBLIC_CONVEX_URL is required. Run `npx convex dev` in the web folder to configure."
      );
    }
    client = new ConvexHttpClient(url);
  }
  return client;
}
