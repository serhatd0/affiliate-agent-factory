"use client";

import { useState } from "react";

const BASE = typeof window !== "undefined" ? window.location.origin : "http://localhost:3002";

export default function ApiDocsPage() {
  const [slug, setSlug] = useState("ornek-makale-slug");
  const [apiKey, setApiKey] = useState("");
  const [response, setResponse] = useState<string>("");

  const fetchArticle = async () => {
    setResponse("Yükleniyor...");
    const headers: Record<string, string> = {};
    if (apiKey) headers["X-API-Key"] = apiKey;

    try {
      const res = await fetch(`${BASE}/api/public/articles/${slug}`, { headers });
      const data = await res.json();
      setResponse(JSON.stringify(data, null, 2));
    } catch (err) {
      setResponse("Hata: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const fetchList = async () => {
    setResponse("Yükleniyor...");
    const headers: Record<string, string> = {};
    if (apiKey) headers["X-API-Key"] = apiKey;

    try {
      const res = await fetch(`${BASE}/api/public/articles?published=1`, { headers });
      const data = await res.json();
      setResponse(JSON.stringify(data, null, 2));
    } catch (err) {
      setResponse("Hata: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <h1 className="text-2xl font-bold">Public API</h1>
      <p className="text-gray-600 dark:text-gray-400">
        Harici siteler makalelerinizi bu API ile çekip kendi sayfalarında
        yayınlayabilir. SaaS tarzı içerik dağıtımı için kullanın.
      </p>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Endpoint&apos;ler</h2>

        <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-900/50">
          <code className="text-sm font-mono">GET /api/public/articles</code>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Makale listesi. <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">?published=1</code> ile sadece yayındakiler.
          </p>
        </div>

        <div className="rounded-lg border border-gray-200 dark:border-gray-700 p-4 bg-gray-50 dark:bg-gray-900/50">
          <code className="text-sm font-mono">GET /api/public/articles/[slug]</code>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Tek makale: title, content (HTML), metaDescription, excerpt, schema (JSON-LD), featured_image.
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">CORS</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          API CORS destekler. Harici siteler doğrudan fetch ile çağırabilir.
          <code className="block mt-2 p-2 bg-gray-100 dark:bg-gray-800 rounded text-xs">
            API_CORS_ORIGIN
          </code>
          env ile belirli domain kısıtlanabilir. Boşsa tüm origin&apos;lere izin verilir.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">API Key (Opsiyonel)</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">API_PUBLIC_KEY</code> env
          tanımlarsanız, isteklerde <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">X-API-Key</code> header gerekir.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Harici sitede kullanım</h2>
        <pre className="p-4 rounded-lg bg-gray-900 text-gray-100 text-sm overflow-x-auto">
{`// Makale çek
const res = await fetch('${BASE}/api/public/articles/makale-slug', {
  headers: { 'X-API-Key': 'KEY' }  // API_PUBLIC_KEY varsa
});
const { title, content, metaDescription, schema, featured_image } = await res.json();

// Sayfada render et
document.title = title;
document.querySelector('article').innerHTML = content;
// JSON-LD: schema'yı <script type="application/ld+json"> ile ekle`}
        </pre>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Test</h2>
        <div className="flex gap-2 flex-wrap">
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Makale slug"
            className="px-3 py-2 border rounded-lg dark:bg-gray-900"
          />
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="API Key (opsiyonel)"
            className="px-3 py-2 border rounded-lg dark:bg-gray-900"
          />
          <button
            type="button"
            onClick={fetchArticle}
            className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800 dark:bg-gray-100 dark:text-gray-900"
          >
            Makale Getir
          </button>
          <button
            type="button"
            onClick={fetchList}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            Liste Getir
          </button>
        </div>
        {response && (
          <pre className="p-4 rounded-lg bg-gray-100 dark:bg-gray-900 text-sm overflow-x-auto max-h-96 overflow-y-auto">
            {response}
          </pre>
        )}
      </section>
    </div>
  );
}
