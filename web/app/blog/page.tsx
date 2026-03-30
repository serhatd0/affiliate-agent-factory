"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";

interface ArticleItem {
  slug: string;
  keyword: string;
  title: string;
  excerpt: string;
  metaDescription: string;
  publish_ready: boolean;
  publishedAt?: string;
}

type Filter = "all" | "published" | "draft";

export default function BlogPage() {
  const [articles, setArticles] = useState<ArticleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    fetch("/api/outputs")
      .then((res) => res.json())
      .then((data) => {
        setArticles(data.outputs || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (filter === "published") return articles.filter((o) => o.publish_ready);
    if (filter === "draft") return articles.filter((o) => !o.publish_ready);
    return articles;
  }, [articles, filter]);

  if (loading) {
    return (
      <div className="py-12 text-center text-gray-500">Loading articles...</div>
    );
  }

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Blog</h1>
      <p className="text-gray-600 dark:text-gray-400">
        Affiliate makaleler. Yayında olanlar onaylanmış, taslaklar review
        bekliyor.
      </p>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
            filter === "all"
              ? "bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
          }`}
        >
          Tümü ({articles.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("published")}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
            filter === "published"
              ? "bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
          }`}
        >
          Yayında ({articles.filter((o) => o.publish_ready).length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("draft")}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
            filter === "draft"
              ? "bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
          }`}
        >
          Taslak ({articles.filter((o) => !o.publish_ready).length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="text-gray-600 dark:text-gray-400">
          {filter === "all"
            ? "Henüz makale yok. Dashboard veya kuyruktan workflow çalıştırın."
            : filter === "published"
              ? "Yayında makale yok. Review onayı aldıktan sonra burada görünür."
              : "Taslak makale yok."}
        </p>
      ) : (
        <div className="grid gap-8">
          {filtered.map((item) => (
            <article
              key={item.slug}
              className="rounded-lg border border-gray-200 dark:border-gray-800 overflow-hidden bg-white dark:bg-gray-900/50 hover:border-gray-300 dark:hover:border-gray-700 transition-colors"
            >
              <Link href={`/blog/${item.slug}`} className="block p-6">
                <div className="flex items-center gap-2 mb-2">
                  {!item.publish_ready && (
                    <span className="text-xs px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200">
                      Taslak
                    </span>
                  )}
                  <h2 className="text-xl font-semibold hover:underline">
                    {item.title}
                  </h2>
                </div>
                {item.excerpt && (
                  <p className="text-gray-600 dark:text-gray-300 line-clamp-2 mb-2">
                    {item.excerpt}
                  </p>
                )}
                {item.publishedAt && (
                  <time
                    dateTime={item.publishedAt}
                    className="text-sm text-gray-500"
                  >
                    {new Date(item.publishedAt).toLocaleDateString()}
                  </time>
                )}
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
