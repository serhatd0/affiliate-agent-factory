"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import WordpressPushButton from "@/app/components/WordpressPushButton";
import WordpressBulkPushButton from "@/app/components/WordpressBulkPushButton";

interface OutputItem {
  slug: string;
  keyword: string;
  title: string;
  excerpt: string;
  metaDescription: string;
  publish_ready: boolean;
  publishedAt?: string;
}

export default function OutputsPage() {
  const [outputs, setOutputs] = useState<OutputItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    fetch("/api/outputs", { signal: ctrl.signal })
      .then((res) => res.json())
      .then((data) => {
        setOutputs(data.outputs || []);
      })
      .catch(() => setOutputs([]))
      .finally(() => {
        clearTimeout(t);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="py-12 text-center text-slate-500 dark:text-slate-400">
        <div className="inline-flex items-center gap-2">
          <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Yükleniyor...
        </div>
        <p className="mt-4 text-sm text-slate-400">15 saniyeden uzun sürerse sayfayı yenileyin.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Makaleler
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Üretilen makaleler. Düzenle veya Blog&apos;da görüntüle.
          </p>
        </div>
        {outputs.length > 0 && (
          <WordpressBulkPushButton
            slugs={outputs.map((o) => o.slug)}
            className="shrink-0"
          />
        )}
      </div>

      {outputs.length === 0 ? (
        <p className="text-slate-600 dark:text-slate-400">
          Henüz makale yok. Dashboard veya Kuyruk&apos;tan workflow çalıştırın.
        </p>
      ) : (
        <div className="grid gap-4">
          {outputs.map((item) => (
            <div
              key={item.slug}
              className="card p-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <h2 className="font-semibold text-lg text-slate-900 dark:text-slate-100">{item.title}</h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    Keyword: {item.keyword}
                  </p>
                  {item.excerpt && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 line-clamp-2">
                      {item.excerpt}
                    </p>
                  )}
                  <div className="flex gap-2 mt-2">
                    <span
                      className={`text-xs px-2 py-0.5 rounded ${
                        item.publish_ready
                          ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200"
                          : "bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200"
                      }`}
                    >
                      {item.publish_ready ? "Yayında" : "Taslak"}
                    </span>
                    {item.publishedAt && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {new Date(item.publishedAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <div className="shrink-0 flex gap-2 flex-wrap">
                  <Link
                    href={`/dashboard/outputs/${item.slug}/edit`}
                    className="btn-secondary text-sm"
                  >
                    Düzenle
                  </Link>
                  <WordpressPushButton slug={item.slug} />
                  <Link
                    href={`/blog/${item.slug}`}
                    className="btn-primary text-sm"
                  >
                    Görüntüle
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
