/**
 * Scraper stage: fetch page HTML.
 * Deterministic - no AI.
 */

export async function scrape(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (compatible; AffiliateAgent/1.0)",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`Scraper: fetch failed ${res.status} ${res.statusText} for ${url}`);
  }
  return res.text();
}
