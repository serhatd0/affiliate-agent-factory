"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type JobStatus = "pending" | "processing" | "completed" | "failed";

interface QueueJob {
  id: string;
  source_url: string | null;
  mode?: string;
  keyword?: string | null;
  status: JobStatus;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  article_count: number | null;
  error_message: string | null;
  result_paths: string | null;
  summary_slug: string | null;
  tenant_id: string | null;
  site_id: string | null;
}

export default function QueuePage() {
  const [sourceUrl, setSourceUrl] = useState("");
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [jobs, setJobs] = useState<QueueJob[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [deleteModal, setDeleteModal] = useState<{ job: QueueJob } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [limitModal, setLimitModal] = useState<{ used: number; limit: number; plan: string } | null>(null);

  const [tenantFilter, setTenantFilter] = useState<string>("");
  const [fetchError, setFetchError] = useState<string | null>(null);
  const FETCH_TIMEOUT = 15000;
  const fetchJobs = useCallback(async (showLoading = false) => {
    if (showLoading) setJobsLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (tenantFilter) params.set("tenant_id", tenantFilter);
      params.set("limit", "100");
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
      const res = await fetch(`/api/queue?${params}`, { signal: ctrl.signal });
      clearTimeout(t);
      const data = await res.json();
      if (res.ok) {
        setJobs(data.jobs ?? []);
        setFetchError(null);
      } else {
        setJobs([]);
        setFetchError(data.error ?? "Veri alınamadı");
      }
    } catch (err) {
      setJobs([]);
      setFetchError("Bağlantı zaman aşımı veya hata. Convex çalışıyor mu?");
    } finally {
      if (showLoading) setJobsLoading(false);
    }
  }, [statusFilter, tenantFilter]);

  const hasActiveJobs = jobs.some(
    (j) => j.status === "pending" || j.status === "processing"
  );
  const pollInterval = hasActiveJobs ? 10_000 : 60_000; // 10s when active, 60s when idle

  useEffect(() => {
    fetchJobs(true);
    const interval = setInterval(() => fetchJobs(false), pollInterval);
    return () => clearInterval(interval);
  }, [fetchJobs, pollInterval]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceUrl.trim()) return;
    setSubmitLoading(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    try {
      const res = await fetch("/api/queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_url: sourceUrl.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setSubmitSuccess(`Link kuyruğa eklendi. Job ID: ${data.job?.id ?? "—"}`);
        setSourceUrl("");
        fetchJobs();
      } else if (res.status === 403 && data.error === "plan_limit_exceeded") {
        setLimitModal({
          used: data.used ?? 0,
          limit: data.limit ?? 5,
          plan: data.plan ?? "free",
        });
      } else {
        setSubmitError(data.error ?? "Kuyruğa eklenemedi");
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "İstek başarısız");
    } finally {
      setSubmitLoading(false);
    }
  }

  const statusLabel: Record<JobStatus, string> = {
    pending: "Bekliyor",
    processing: "İşleniyor",
    completed: "Tamamlandı",
    failed: "Başarısız",
  };

  const statusColor: Record<JobStatus, string> = {
    pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200",
    processing: "bg-accent-100 text-accent-800 dark:bg-accent-900/30 dark:text-accent-200",
    completed: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200",
    failed: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200",
  };

  async function handleDelete() {
    if (!deleteModal) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/queue/${deleteModal.job.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteModal(null);
        fetchJobs(true);
      }
    } finally {
      setDeleteLoading(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Link Kuyruğu
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-1">
          Affiliate linklerini kuyruğa ekleyin, Worker otomatik makale üretecek.
        </p>
      </div>

      {fetchError && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-amber-800 dark:text-amber-200 text-sm">
          {fetchError}
        </div>
      )}

      <section className="card p-6">
        <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100">Yeni link ekle</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
          Affiliate linkini girin. Sistem kuyruğa alacak, Worker sırayla makaleler oluşturacak.
        </p>
        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://www.hepsiburada.com/... veya https://..."
            className="flex-1 px-4 py-2.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:ring-2 focus:ring-accent-500/50 focus:border-accent-500"
            disabled={submitLoading}
          />
          <button
            type="submit"
            disabled={submitLoading || !sourceUrl.trim()}
            className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitLoading ? "Ekleniyor..." : "Kuyruğa ekle"}
          </button>
        </form>
        {submitError && (
          <div className="mt-4 p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 text-sm">
            {submitError}
          </div>
        )}
        {submitSuccess && (
          <div className="mt-4 p-4 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 text-emerald-800 dark:text-emerald-200 text-sm">
            {submitSuccess}
          </div>
        )}
      </section>

      <section className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Kuyruk</h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => fetchJobs(true)}
              disabled={jobsLoading}
              className="btn-secondary text-sm"
            >
              {jobsLoading ? "Yükleniyor..." : "Yenile"}
            </button>
            <select
              value={tenantFilter}
              onChange={(e) => setTenantFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 text-sm"
              title="Tenant"
            >
              <option value="">Tüm tenantlar</option>
              <option value="default">Default</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800/50 text-slate-900 dark:text-slate-100 text-sm"
            >
              <option value="">Tümü</option>
              <option value="pending">Bekliyor</option>
              <option value="processing">İşleniyor</option>
              <option value="completed">Tamamlandı</option>
              <option value="failed">Başarısız</option>
            </select>
          </div>
        </div>

        {jobsLoading ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Yükleniyor...</p>
        ) : jobs.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Henüz job yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-300">Link</th>
                  <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-300">Durum</th>
                  <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-300">Makale</th>
                  <th className="text-left py-2 font-medium text-slate-600 dark:text-slate-300">Tarih</th>
                  <th className="text-right py-2 font-medium w-20 text-slate-600 dark:text-slate-300">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-3">
                      {job.mode === "single" ? (
                        <span className="text-slate-700 dark:text-slate-300 truncate max-w-[300px] block" title={job.keyword ?? ""}>
                          {job.keyword ?? "—"}
                        </span>
                      ) : job.source_url ? (
                        <a
                          href={job.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-accent-600 dark:text-accent-400 hover:underline truncate max-w-[300px] block"
                        >
                          {job.source_url}
                        </a>
                      ) : (
                        <span className="text-slate-700 dark:text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-medium ${statusColor[job.status]}`}
                      >
                        {statusLabel[job.status]}
                      </span>
                    </td>
                    <td className="py-3 text-slate-600 dark:text-slate-400">
                      {job.article_count != null
                        ? `${job.article_count} makale`
                        : "—"}
                    </td>
                    <td className="py-3 text-slate-600 dark:text-slate-400">
                      {new Date(job.created_at).toLocaleString("tr-TR")}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteModal({ job })}
                        className="px-2 py-1 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
                      >
                        Sil
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-6">
        <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100">Akış</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
          Employee → Panel → Database queue → Worker → Scraper → Keyword engine → Article generator → SEO optimizer → Publisher → Blog
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Worker&apos;ı başlatmak için: <code className="bg-slate-100 dark:bg-slate-800 px-1 rounded">npm run worker</code> (affiliate-agent-factory dizininde)
        </p>
      </section>

      {limitModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setLimitModal(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl shadow-xl p-6 max-w-md mx-4 border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold mb-2 text-slate-900 dark:text-slate-100">
              Plan limiti doldu
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Bu ay {limitModal.used}/{limitModal.limit} makale kullanıldı. Kuyruğa link eklemek için planı yükseltin.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Mevcut plan: {limitModal.plan}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setLimitModal(null)}
                className="btn-secondary"
              >
                Kapat
              </button>
              <Link href="/dashboard/billing" className="btn-primary">
                Kullanımı görüntüle
              </Link>
            </div>
          </div>
        </div>
      )}

      {deleteModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => !deleteLoading && setDeleteModal(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-xl shadow-xl p-6 max-w-md mx-4 border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold mb-2 text-slate-900 dark:text-slate-100">Kaydı sil</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
              Bu linki kuyruktan silmek istediğinize emin misiniz?
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 truncate">
              {deleteModal.job.source_url}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => !deleteLoading && setDeleteModal(null)}
                className="btn-secondary"
              >
                İptal
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteLoading}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {deleteLoading ? "Siliniyor..." : "Sil"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <Link href="/dashboard" className="btn-secondary">
          Genel Bakış
        </Link>
        <Link href="/dashboard/outputs" className="btn-secondary">
          Makaleler
        </Link>
        <Link href="/blog" className="btn-secondary">
          Blog
        </Link>
      </div>
    </div>
  );
}
