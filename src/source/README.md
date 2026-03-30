# Multi-Source Adapter Architecture

Extensible architecture for parsing products from multiple e-commerce and affiliate sources.

## Layers

### 1. Source Resolver (`sourceResolver.ts`)
- Resolves short links (amzn.to, bit.ly, etc.)
- Follows redirects
- Classifies link type: `product`, `list`, `category`, `unknown`

### 2. Source Detector (`sourceDetector.ts`)
- Identifies platform and domain
- Returns: platform, domain, language, locale, currency, market
- Supported: Hepsiburada, Trendyol, N11, Amazon (com, co.uk, de, fr, it, es, com.tr)

### 3. Adapters (`adapters/`)
Each adapter implements `BaseAdapter`:
- `supports(url)` - whether this adapter handles the URL
- `parseProduct(ctx)` - extract single product from product page
- `parseList(ctx)` - extract multiple products from list/category page

All adapters output the same `NormalizedProduct` structure.

## Adding a New Marketplace

1. Create `adapters/yourplatformAdapter.ts`:

```ts
import { BaseAdapter, type AdapterContext } from "./baseAdapter.js";
import type { NormalizedProduct } from "../types.js";

export class YourPlatformAdapter extends BaseAdapter {
  readonly platform = "yourplatform";

  supports(url: string): boolean {
    return /yourplatform\.com$/i.test(new URL(url).hostname);
  }

  async parseProduct(ctx: AdapterContext): Promise<NormalizedProduct> {
    // Parse HTML, return this.toNormalized(...)
  }

  async parseList(ctx: AdapterContext): Promise<NormalizedProduct[]> {
    // Parse HTML, return array of this.toNormalized(...)
  }
}
```

2. Register in `sourceDetector.ts` (add domain rules)
3. Register in `adapterRegistry.ts`: `platformAdapters.unshift(new YourPlatformAdapter())`

## Usage

```ts
import { parseSource, resolveSourceUrl, detectSource } from "./source/index.js";

// Full pipeline
const result = await parseSource("https://www.hepsiburada.com/...");

// Or step by step
const resolved = await resolveSourceUrl(url);
const info = detectSource(resolved.final);
```

## CLI

```bash
SOURCE_URL=https://... npm run parse-source
SOURCE_URL=https://... npm run run-from-url
```
