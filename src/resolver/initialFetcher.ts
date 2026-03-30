/**
 * Initial Fetch: fetch page HTML before locale resolution.
 * Needed for HTML lang attribute, currency symbols.
 * Deterministic - no AI.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (compatible; AffiliateAgent/1.0)";

export async function initialFetch(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`InitialFetch: failed ${res.status} ${res.statusText} for ${url}`);
  }
  return res.text();
}
