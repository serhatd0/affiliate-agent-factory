#!/usr/bin/env npx tsx
/**
 * Public API test script.
 * Çalıştırma: npx tsx scripts/test-api.ts
 * Web sunucusu çalışıyor olmalı (npm run web:dev)
 */

const BASE = process.env.API_BASE ?? "http://localhost:3002";

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✓ ${name}`);
  } catch (err) {
    console.error(`✗ ${name}`);
    console.error("  ", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}

async function main() {
  console.log("API Base:", BASE);
  console.log("---\n");

  await test("GET /api/public/articles - liste döner", async () => {
    const res = await fetch(`${BASE}/api/public/articles`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.articles)) throw new Error("articles array yok");
    console.log(`  → ${data.articles.length} makale`);
  });

  await test("GET /api/public/articles?published=1 - yayında filtre", async () => {
    const res = await fetch(`${BASE}/api/public/articles?published=1`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    const allReady = (data.articles as { publish_ready?: boolean }[]).every(
      (a) => a.publish_ready === true
    );
    if (!allReady && data.articles.length > 0) {
      throw new Error("published=1 ile taslak dönmemeli");
    }
  });

  await test("GET /api/public/articles/[slug] - bilinen slug", async () => {
    const listRes = await fetch(`${BASE}/api/public/articles`);
    const list = await listRes.json();
    const slug = list.articles?.[0]?.slug;
    if (!slug) {
      console.log("  → (makale yok, atlandı)");
      return;
    }
    const res = await fetch(`${BASE}/api/public/articles/${encodeURIComponent(slug)}`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const data = await res.json();
    if (!data.title || !data.content) throw new Error("title veya content yok");
    if (!data.schema || !data.schema["@graph"]) throw new Error("schema yok");
    console.log(`  → ${slug}: ${data.title.slice(0, 40)}...`);
  });

  await test("GET /api/public/articles/olmayan-slug - 404", async () => {
    const res = await fetch(`${BASE}/api/public/articles/olmayan-slug-xyz-123`);
    if (res.status !== 404) throw new Error(`404 bekleniyordu, ${res.status} geldi`);
  });

  await test("CORS header - Access-Control-Allow-Origin", async () => {
    const res = await fetch(`${BASE}/api/public/articles`, {
      method: "OPTIONS",
    });
    const cors = res.headers.get("Access-Control-Allow-Origin");
    if (!cors) throw new Error("CORS header yok");
    console.log(`  → ${cors}`);
  });

  console.log("\n--- Testler tamamlandı");
}

main();
