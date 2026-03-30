"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface PlanUsage {
  plan: string;
  used_this_month: number;
  limit: number | null;
  unlimited: boolean;
}

interface QueueJob {
  id: string;
  source_url: string | null;
  mode?: string;
  keyword?: string | null;
  status: string;
  created_at: string;
  completed_at?: string | null;
  article_count?: number | null;
  summary_slug?: string | null;
}

interface Stats {
  articles: number;
  queue: { pending: number; processing: number; completed: number; total: number };
  processing_jobs?: QueueJob[];
  completed_jobs?: QueueJob[];
  billing: { articles_generated: number; api_calls: number };
  plan_usage?: PlanUsage;
}

export default function DashboardPage() {
  const [sourceUrl, setSourceUrl] = useState("");
  const [keyword, setKeyword] = useState("");
  const [affiliateLinksJson, setAffiliateLinksJson] = useState("");
  const [prepareLoading, setPrepareLoading] = useState(false);
  const [runLoading, setRunLoading] = useState(false);
  const [runProgress, setRunProgress] = useState<{ percent: number; stepLabel: string } | null>(null);
  const [prepareError, setPrepareError] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<{ success: boolean; slug?: string; message?: string; error?: string } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [limitModal, setLimitModal] = useState<{ used: number; limit: number; plan: string } | null>(null);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueResult, setQueueResult] = useState<{ success: boolean; message?: string } | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    fetch("/api/dashboard/stats", { signal: ctrl.signal })
      .then((res) => res.json())
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => clearTimeout(t));
  }, [runResult, queueResult]);

  const pollInterval = (stats?.processing_jobs?.length ?? 0) > 0 ? 8000 : 30000;
  useEffect(() => {
    if (!stats) return;
    const id = setInterval(() => {
      fetch("/api/dashboard/stats")
        .then((res) => res.json())
        .then(setStats)
        .catch(() => {});
    }, pollInterval);
    return () => clearInterval(id);
  }, [stats?.processing_jobs?.length, pollInterval]);

  async function handleAddToQueue() {
    if (!sourceUrl.trim()) return;
    setQueueLoading(true);
    setQueueResult(null);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_url: sourceUrl.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setQueueResult({ success: true, message: `Kuyruğa eklendi. Worker işleyecek. Job ID: ${data.job?.id ?? "—"}` });
      } else if (res.status === 403 && data.error === "plan_limit_exceeded") {
        setLimitModal({ used: data.used ?? 0, limit: data.limit ?? 5, plan: data.plan ?? "free" });
      } else {
        setQueueResult({ success: false, message: data.error ?? "Kuyruğa eklenemedi" });
      }
    } catch (err) {
      setQueueResult({ success: false, message: err instanceof Error ? err.message : "İstek başarısız" });
    } finally {
      setQueueLoading(false);
    }
  }

  async function handlePrepare() {
    if (!sourceUrl.trim()) return;
    if (stats?.plan_usage && !stats.plan_usage.unlimited && stats.plan_usage.limit != null) {
      if (stats.plan_usage.used_this_month >= stats.plan_usage.limit) {
        setLimitModal({
          used: stats.plan_usage.used_this_month,
          limit: stats.plan_usage.limit,
          plan: stats.plan_usage.plan ?? "free",
        });
        return;
      }
    }
    setPrepareLoading(true);
    setPrepareError(null);
    setRunResult(null);
    try {
      const res = await fetch("/api/prepare-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_url: sourceUrl.trim() }),
      });
      const text = await res.text();
      if (!text) {
        setPrepareError("Boş yanıt alındı");
        return;
      }
      let data: { keyword?: string; affiliate_links?: Record<string, string>; error?: string; details?: string; used?: number; limit?: number; plan?: string };
      try {
        data = JSON.parse(text);
      } catch {
        setPrepareError("Geçersiz yanıt: " + text.slice(0, 200));
        return;
      }
      if (res.status === 403 && data.error === "plan_limit_exceeded") {
        setLimitModal({ used: data.used ?? 0, limit: data.limit ?? 5, plan: data.plan ?? "free" });
        return;
      }
      if (!res.ok) {
        setPrepareError(data.error || data.details || "Hazırlama başarısız");
        return;
      }
      setKeyword(data.keyword || "");
      setAffiliateLinksJson(
        data.affiliate_links
          ? JSON.stringify(data.affiliate_links, null, 2)
          : ""
      );
    } catch (err) {
      setPrepareError(err instanceof Error ? err.message : "İstek başarısız");
    } finally {
      setPrepareLoading(false);
    }
  }

  async function handleRun() {
    if (!keyword.trim()) return;
    setRunLoading(true);
    setRunResult(null);
    setRunProgress(null);
    setPrepareError(null);
    let affiliate_links: Record<string, string> = {};
    if (affiliateLinksJson.trim()) {
      try {
        affiliate_links = JSON.parse(affiliateLinksJson) as Record<string, string>;
      } catch {
        setRunResult({ success: false, error: "Geçersiz affiliate links JSON" });
        setRunLoading(false);
        return;
      }
    }
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          keyword: keyword.trim(),
          affiliate_links,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403 && data.error === "plan_limit_exceeded") {
        setLimitModal({ used: data.used ?? 0, limit: data.limit ?? 5, plan: data.plan ?? "free" });
        setRunLoading(false);
        return;
      }
      if (!res.ok) {
        setRunResult({ success: false, error: data.error || "Kuyruğa eklenemedi" });
        setRunLoading(false);
        return;
      }
      setRunResult({
        success: true,
        slug: undefined,
        message: `Kuyruğa eklendi. Worker işleyecek. Siteden çıksanız da makale tamamlanacak. Job ID: ${data.job?.id ?? "—"}`,
      });
    } catch (err) {
      setRunResult({ success: false, error: err instanceof Error ? err.message : "İstek başarısız" });
    } finally {
      setRunLoading(false);
    }
  }

  const usagePercent = stats?.plan_usage && stats.plan_usage.limit
    ? Math.min(100, (stats.plan_usage.used_this_month / stats.plan_usage.limit) * 100)
    : 0;
  const isNearLimit = usagePercent >= 80;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Genel Bakış
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          AI ile makale üretin, kuyruğu yönetin.
        </p>
      </div>

      {!stats && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-amber-800 dark:text-amber-200 text-sm">
          Veriler yüklenemedi. <code className="bg-amber-100 dark:bg-amber-900/50 px-1 rounded">npx convex dev</code> çalışıyor mu? Sayfayı yenileyin.
        </div>
      )}
      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/dashboard/outputs" className="card p-5 block hover:shadow-card-hover transition-all duration-300 hover:-translate-y-0.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-100 dark:bg-accent-900/30 text-accent-600 dark:text-accent-400">
                <span className="text-xl">📝</span>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Makaleler
                </p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {stats.articles}
                </p>
              </div>
            </div>
          </Link>
          <Link href="/dashboard/queue" className="card p-5 block hover:shadow-card-hover transition-all duration-300 hover:-translate-y-0.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400">
                <span className="text-xl">🔗</span>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Kuyruk
                </p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {stats.queue.pending + stats.queue.processing} bekliyor
                </p>
              </div>
            </div>
          </Link>
          <Link href="/dashboard/billing" className="card p-5 block hover:shadow-card-hover transition-all duration-300 hover:-translate-y-0.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
                <span className="text-xl">📈</span>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Üretilen
                </p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {stats.billing.articles_generated}
                </p>
              </div>
            </div>
          </Link>
          <div className="card p-5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                <span className="text-xl">⚡</span>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  API Çağrısı
                </p>
                <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {stats.billing.api_calls}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Devam eden ve tamamlanan işler */}
      {stats && (stats.processing_jobs?.length ?? 0) + (stats.completed_jobs?.length ?? 0) > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              Devam eden işler
            </h2>
            {stats.processing_jobs && stats.processing_jobs.length > 0 ? (
              <ul className="space-y-3">
                {stats.processing_jobs.map((job) => (
                  <li
                    key={job.id}
                    className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200/50 dark:border-amber-800/30"
                  >
                    <span className="text-sm text-slate-700 dark:text-slate-300 truncate flex-1">
                      {job.mode === "single" ? job.keyword : job.source_url}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded bg-amber-200/50 dark:bg-amber-800/30 text-amber-800 dark:text-amber-200 shrink-0">
                      İşleniyor
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">Devam eden iş yok.</p>
            )}
          </div>
          <div className="card p-6">
            <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Tamamlanan işler
            </h2>
            {stats.completed_jobs && stats.completed_jobs.length > 0 ? (
              <ul className="space-y-3">
                {stats.completed_jobs.map((job) => (
                  <li
                    key={job.id}
                    className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-800/30"
                  >
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-slate-700 dark:text-slate-300 truncate block">
                        {job.mode === "single" ? job.keyword : job.source_url}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {job.article_count != null ? `${job.article_count} makale` : ""}
                        {job.summary_slug && (
                          <Link
                            href={job.mode === "single" ? `/blog/${job.summary_slug}` : "/dashboard/outputs"}
                            className="ml-2 text-accent-600 dark:text-accent-400 hover:underline"
                          >
                            Görüntüle
                          </Link>
                        )}
                      </span>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded bg-emerald-200/50 dark:bg-emerald-800/30 text-emerald-800 dark:text-emerald-200 shrink-0">
                      Tamamlandı
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">Henüz tamamlanan iş yok.</p>
            )}
          </div>
        </div>
      )}

      {/* Plan Usage Card */}
      {stats?.plan_usage && !stats.plan_usage.unlimited && (
        <div className={`relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
          isNearLimit
            ? "border-amber-300 dark:border-amber-700/50 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20"
            : "border-slate-200 dark:border-slate-700 bg-gradient-to-r from-white to-accent-50/20 dark:from-slate-900 dark:to-accent-950/10"
        }`}>
          <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-bl from-accent-500/5 to-transparent rounded-full -translate-y-16 translate-x-16" />
          <div className="relative flex items-center gap-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200/50 dark:border-slate-700/50 shadow-sm">
              <span className="text-2xl">💎</span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {stats.plan_usage.plan.charAt(0).toUpperCase() + stats.plan_usage.plan.slice(1)} Plan
                </p>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  {stats.plan_usage.used_this_month} / {stats.plan_usage.limit} makale
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    isNearLimit
                      ? "bg-gradient-to-r from-amber-500 to-orange-400"
                      : "bg-gradient-to-r from-accent-500 to-accent-400"
                  }`}
                  style={{
                    width: `${usagePercent}%`,
                  }}
                />
              </div>
            </div>
            <Link
              href="/pricing"
              className="shrink-0 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-accent-500 to-accent-600 hover:from-accent-600 hover:to-accent-700 text-white shadow-sm hover:shadow-md transition-all duration-300"
            >
              Yükselt
            </Link>
          </div>
        </div>
      )}

      {/* Limit Modal */}
      {limitModal && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50"
          onClick={() => setLimitModal(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl p-7 max-w-md mx-4 border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-center mb-5">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 flex items-center justify-center">
                <span className="text-3xl">⚠️</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Plan Limiti Doldu
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-2 text-center">
              Bu ay <strong>{limitModal.used}/{limitModal.limit}</strong> makale kullanıldı.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 text-center">
              Daha fazla makale üretmek için planınızı yükseltin.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setLimitModal(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Kapat
              </button>
              <Link
                href="/pricing"
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-center bg-gradient-to-r from-accent-500 to-accent-600 hover:from-accent-600 hover:to-accent-700 text-white shadow-md transition-all"
              >
                Planları Gör
              </Link>
            </div>
          </div>
        </div>
      )}

      <section className="card p-6">
        <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100">Adım 1: Link girin</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          Ürün veya kategori linkini yapıştırın. <strong>AI ile hazırla</strong> → tek makale (hemen). <strong>Kuyruğa ekle</strong> → Worker işleyecek (cluster modu, 10–50 makale).
        </p>
        <div className="flex flex-wrap gap-3">
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => { setSourceUrl(e.target.value); setQueueResult(null); }}
            placeholder="https://www.amazon.com/dp/... veya https://..."
            className="flex-1 min-w-[200px] px-4 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
            disabled={prepareLoading || queueLoading}
          />
          <button
            onClick={handlePrepare}
            disabled={prepareLoading || queueLoading || !sourceUrl.trim()}
            className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {prepareLoading ? "Hazırlanıyor..." : "AI ile hazırla"}
          </button>
          <button
            onClick={handleAddToQueue}
            disabled={prepareLoading || queueLoading || !sourceUrl.trim()}
            className="btn-secondary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {queueLoading ? "Ekleniyor..." : "Kuyruğa ekle"}
          </button>
        </div>
        {queueResult && (
          <div
            className={`mt-4 p-4 rounded-lg text-sm ${
              queueResult.success
                ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-200"
                : "bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200"
            }`}
          >
            {queueResult.message}
          </div>
        )}
        {prepareError && (
          <div className="mt-4 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 text-sm">
            {prepareError}
          </div>
        )}
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100">Adım 2: Kontrol et ve düzenle</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          AI hazırladıktan sonra keyword ve affiliate linkleri kontrol edip düzenleyebilirsiniz.
        </p>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1 text-slate-700 dark:text-slate-300">Keyword</label>
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="e.g. best laptop for students"
              className="w-full px-4 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
              disabled={runLoading}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1 text-slate-700 dark:text-slate-300">Affiliate Links (JSON)</label>
            <textarea
              value={affiliateLinksJson}
              onChange={(e) => setAffiliateLinksJson(e.target.value)}
              placeholder={'{\n  "Product Name": "https://...",\n  "default": "https://..."\n}'}
              rows={6}
              className="w-full px-4 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder-slate-400 font-mono text-sm focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
              disabled={runLoading}
            />
          </div>
        </div>
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100">Adım 3: Run</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          Her şey hazır olduğunda workflow&apos;u çalıştırın.
        </p>
        <button
          onClick={handleRun}
          disabled={runLoading || !keyword.trim()}
          className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {runLoading ? "Çalışıyor..." : "Run"}
        </button>
        {runLoading && (
          <div className="mt-4 text-sm text-slate-600 dark:text-slate-400">
            Kuyruğa ekleniyor...
          </div>
        )}
        {runResult && (
          <div
            className={`mt-4 p-4 rounded-lg ${
              runResult.success
                ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-200"
                : "bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200"
            }`}
          >
            {runResult.success ? (
              <p className="text-sm">
                {runResult.message ?? (
                  <>
                    Tamamlandı:{" "}
                    <Link href={`/blog/${runResult.slug}`} className="underline font-medium hover:text-accent-600">
                      Makaleyi görüntüle
                    </Link>
                  </>
                )}
              </p>
            ) : (
              <p className="text-sm whitespace-pre-wrap">{runResult.error}</p>
            )}
          </div>
        )}
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100">Hızlı linkler</h2>
        <div className="flex gap-3 flex-wrap">
          <Link href="/dashboard/queue" className="btn-secondary">
            Link kuyruğu
          </Link>
          <Link href="/dashboard/outputs" className="btn-secondary">
            Tüm çıktılar
          </Link>
          <Link href="/dashboard/billing" className="btn-secondary">
            Kullanım & Plan
          </Link>
          <Link href="/pricing" className="btn-secondary flex items-center gap-1.5">
            <span>💎</span> Planları Gör
          </Link>
          <Link href="/blog" className="btn-secondary">
            Blog
          </Link>
        </div>
      </section>
    </div>
  );
}
