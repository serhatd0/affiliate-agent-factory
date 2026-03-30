/**
 * Convex HTTP client for Next.js API routes (server-side).
 */

import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const url = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";

let client: ConvexHttpClient | null = null;

export function getConvexServerClient(): ConvexHttpClient {
  if (!client) {
    if (!url) {
      throw new Error(
        "NEXT_PUBLIC_CONVEX_URL is required. Run `npx convex dev` in the web folder."
      );
    }
    client = new ConvexHttpClient(url);
  }
  return client;
}

export { api };
