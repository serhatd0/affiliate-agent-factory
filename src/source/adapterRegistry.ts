/**
 * Adapter registry: routes URLs to the appropriate parser adapter.
 * Platform-specific adapters are tried first; generic adapter is fallback.
 */

import type { BaseAdapter } from "./adapters/baseAdapter.js";
import { AmazonAdapter } from "./adapters/amazonAdapter.js";
import { HepsiburadaAdapter } from "./adapters/hepsiburadaAdapter.js";
import { TrendyolAdapter } from "./adapters/trendyolAdapter.js";
import { N11Adapter } from "./adapters/n11Adapter.js";
import { GenericAdapter } from "./adapters/genericAdapter.js";

const platformAdapters: BaseAdapter[] = [
  new AmazonAdapter(),
  new HepsiburadaAdapter(),
  new TrendyolAdapter(),
  new N11Adapter(),
];

const genericAdapter = new GenericAdapter();

/**
 * Get the adapter for a given URL.
 * Platform-specific adapters are tried first; generic is fallback.
 */
export function getAdapterForUrl(url: string): BaseAdapter {
  for (const adapter of platformAdapters) {
    if (adapter.supports(url)) {
      return adapter;
    }
  }
  return genericAdapter;
}

/**
 * Register a new adapter (for extensibility).
 * New adapters are prepended so they take precedence.
 */
export function registerAdapter(adapter: BaseAdapter): void {
  platformAdapters.unshift(adapter);
}
