"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

interface BillingSummary {
  articles_generated: number;
  api_calls: number;
}

interface BillingEvent {
  id: string;
  tenant_id: string;
  event_type: string;
  quantity: number;
  created_at: string;
}

interface PlanUsage {
  plan: string;
  used_this_month: number;
  limit: number | null;
  unlimited: boolean;
}

interface PlanMeta {
  name: string;
  price: number;
  description: string;
  features: string[];
}

interface PlanLimits {
  articles_per_month: number;
  sites_per_tenant: number;
  api_enabled: boolean;
}

interface Invoice {
  id: string;
  amount: number;
  status: string;
  created_at: string;
  stripe_invoice_id?: string;
}

interface BillingData {
  summary: BillingSummary;
  plan_usage?: PlanUsage;
  events: BillingEvent[];
  invoices?: Invoice[];
}

interface PlanDetail {
  plan: string;
  limits: PlanLimits;
  meta: PlanMeta;
}

export default function BillingPage() {
  const searchParams = useSearchParams();
  const [data, setData] = useState<BillingData | null>(null);
  const [planDetail, setPlanDetail] = useState<PlanDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);

  useEffect(() => {
    if (searchParams.get("success") === "1") {
      setShowSuccessBanner(true);
      window.history.replaceState({}, "", "/dashboard/billing");
      const t = setTimeout(() => setShowSuccessBanner(false), 6000);
      return () => clearTimeout(t);
    }
  }, [searchParams]);

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    Promise.all([
      fetch("/api/billing", { signal: ctrl.signal }).then((r) => r.json()),
      fetch("/api/tenant/plan", { signal: ctrl.signal }).then((r) => r.json()),
    ])
      .then(([billingData, planData]) => {
        setData(billingData);
        setPlanDetail(planData);
      })
      .catch(() => {
        setData({
          summary: { articles_generated: 0, api_calls: 0 },
          events: [],
          plan_usage: { plan: "free", used_this_month: 0, limit: 5, unlimited: false },
        });
        setPlanDetail({
          plan: "free",
          limits: { articles_per_month: 5, sites_per_tenant: 1, api_enabled: false },
          meta: { name: "Free", price: 0, description: "", features: [] },
        });
      })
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

  const summary = data?.summary ?? { articles_generated: 0, api_calls: 0 };
  const planUsage = data?.plan_usage;
  const events = data?.events ?? [];
  const invoices = data?.invoices ?? [];
  const usagePercent = planUsage && planUsage.limit
    ? Math.min(100, (planUsage.used_this_month / planUsage.limit) * 100)
    : 0;
  const isNearLimit = usagePercent >= 80;
  const isAtLimit = usagePercent >= 100;

  return (
    <div className="space-y-8">
      {showSuccessBanner && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-5 py-4 flex items-center gap-3">
          <span className="text-2xl">✅</span>
          <div>
            <p className="font-semibold text-emerald-800 dark:text-emerald-200">Ödeme başarılı!</p>
            <p className="text-sm text-emerald-600 dark:text-emerald-400">Planınız güncellendi.</p>
          </div>
          <button
            onClick={() => setShowSuccessBanner(false)}
            className="ml-auto text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-200"
            aria-label="Kapat"
          >
            ✕
          </button>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Kullanım & Plan
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Plan bilginiz, kullanım istatistikleriniz ve faturalandırma.
          </p>
        </div>
        <Link
          href="/pricing"
          className="btn-primary flex items-center gap-2"
        >
          <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M12.577 4.878a.75.75 0 01.919-.53l4.78 1.281a.75.75 0 01.531.919l-1.281 4.78a.75.75 0 01-1.449-.387l.81-3.022a19.407 19.407 0 00-5.594 5.203.75.75 0 01-1.139.093L7 10.06l-4.72 4.72a.75.75 0 01-1.06-1.06l5.25-5.25a.75.75 0 011.06 0l3.074 3.073a20.923 20.923 0 015.545-4.931l-3.042.815a.75.75 0 01-.53-.919z" clipRule="evenodd" />
          </svg>
          Planları Görüntüle
        </Link>
      </div>

      {/* Plan Card */}
      {planUsage && planDetail && (
        <div className={`relative overflow-hidden rounded-2xl border p-6 ${
          isAtLimit
            ? "border-red-300 dark:border-red-700/50 bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-950/20 dark:to-orange-950/20"
            : isNearLimit
            ? "border-amber-300 dark:border-amber-700/50 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20"
            : "border-slate-200 dark:border-slate-700 bg-gradient-to-br from-white to-accent-50/20 dark:from-slate-900 dark:to-accent-950/10"
        }`}>
          {/* Background decoration */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-accent-500/5 to-transparent rounded-full -translate-y-32 translate-x-32" />

          <div className="relative">
            <div className="flex items-start justify-between mb-6">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {planDetail.meta?.name || planUsage.plan} Plan
                  </h2>
                  <span className={`text-xs px-3 py-1 rounded-full font-semibold ${
                    planUsage.plan === "free"
                      ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      : "bg-accent-100 dark:bg-accent-900/30 text-accent-700 dark:text-accent-300"
                  }`}>
                    {planUsage.plan === "free" ? "Ücretsiz" : "Aktif"}
                  </span>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {planDetail.meta?.description}
                </p>
              </div>
              {planDetail.meta && planDetail.meta.price > 0 && (
                <div className="text-right">
                  <span className="text-3xl font-extrabold text-slate-900 dark:text-white">${planDetail.meta.price}</span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">/ay</span>
                </div>
              )}
            </div>

            {/* Usage Progress */}
            {planUsage.unlimited ? (
              <div className="flex items-center gap-3 p-4 rounded-xl bg-white/60 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/50">
                <span className="text-2xl">♾️</span>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Sınırsız Makale</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Bu ay {planUsage.used_this_month} makale üretildi</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">
                    Bu ay kullanılan: <strong className="text-slate-900 dark:text-slate-100">{planUsage.used_this_month}</strong> / {planUsage.limit} makale
                  </span>
                  <span className={`font-semibold ${
                    isAtLimit ? "text-red-600 dark:text-red-400" : isNearLimit ? "text-amber-600 dark:text-amber-400" : "text-accent-600 dark:text-accent-400"
                  }`}>
                    %{Math.round(usagePercent)}
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isAtLimit
                        ? "bg-gradient-to-r from-red-500 to-red-400"
                        : isNearLimit
                        ? "bg-gradient-to-r from-amber-500 to-yellow-400"
                        : "bg-gradient-to-r from-accent-500 to-accent-400"
                    }`}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
                {isAtLimit && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-red-100 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50">
                    <span className="text-lg">⚠️</span>
                    <div>
                      <p className="text-sm font-semibold text-red-700 dark:text-red-300">Limit doldu!</p>
                      <p className="text-xs text-red-600 dark:text-red-400">
                        Daha fazla makale üretmek için{" "}
                        <Link href="/pricing" className="underline font-semibold hover:text-red-500">planınızı yükseltin</Link>.
                      </p>
                    </div>
                  </div>
                )}
                {isNearLimit && !isAtLimit && (
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-100 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
                    <span className="text-lg">💡</span>
                    <p className="text-xs text-amber-700 dark:text-amber-300">
                      Limitinize yaklaşıyorsunuz.{" "}
                      <Link href="/pricing" className="underline font-semibold hover:text-amber-500">Planınızı yükseltin</Link>.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Plan features */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/50 text-center">
                <p className="text-xl font-bold text-slate-900 dark:text-white">
                  {planDetail.limits.articles_per_month < 0 ? "∞" : planDetail.limits.articles_per_month}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Makale/Ay</p>
              </div>
              <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/50 text-center">
                <p className="text-xl font-bold text-slate-900 dark:text-white">{planDetail.limits.sites_per_tenant}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Site</p>
              </div>
              <div className="p-3 rounded-xl bg-white/60 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/50 text-center">
                <p className="text-xl font-bold text-slate-900 dark:text-white">{planDetail.limits.api_enabled ? "✓" : "—"}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">API</p>
              </div>
            </div>

            {/* Upgrade button */}
            {planUsage.plan !== "enterprise" && (
              <Link
                href="/pricing"
                className="mt-5 w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-accent-500 to-accent-600 hover:from-accent-600 hover:to-accent-700 text-white font-semibold text-sm shadow-md shadow-accent-500/20 hover:shadow-lg hover:shadow-accent-500/30 transition-all duration-300"
              >
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M12.577 4.878a.75.75 0 01.919-.53l4.78 1.281a.75.75 0 01.531.919l-1.281 4.78a.75.75 0 01-1.449-.387l.81-3.022a19.407 19.407 0 00-5.594 5.203.75.75 0 01-1.139.093L7 10.06l-4.72 4.72a.75.75 0 01-1.06-1.06l5.25-5.25a.75.75 0 011.06 0l3.074 3.073a20.923 20.923 0 015.545-4.931l-3.042.815a.75.75 0 01-.53-.919z" clipRule="evenodd" />
                </svg>
                Planı Yükselt
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent-100 dark:bg-accent-900/30 text-accent-600 dark:text-accent-400">
              <span className="text-2xl">📝</span>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Toplam Makale
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {summary.articles_generated}
              </p>
            </div>
          </div>
        </div>
        <div className="card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400">
              <span className="text-2xl">⚡</span>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                API Çağrısı
              </p>
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {summary.api_calls}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice History */}
      {invoices.length > 0 && (
        <div className="card overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-700 px-6 py-4">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Fatura Geçmişi
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Son faturalarınız
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                  <th className="px-6 py-3 text-left font-medium text-slate-600 dark:text-slate-300">Tarih</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600 dark:text-slate-300">Tutar</th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600 dark:text-slate-300">Durum</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id} className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400">
                      {new Date(inv.created_at).toLocaleString("tr-TR")}
                    </td>
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">
                      ${inv.amount.toFixed(2)}
                    </td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        inv.status === "paid"
                          ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}>
                        {inv.status === "paid" ? "Ödendi" : inv.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Events Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-700 px-6 py-4">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            Kullanım Geçmişi
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Son 50 kullanım kaydı
          </p>
        </div>
        {events.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <span className="text-4xl mb-3 block">📊</span>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Henüz kayıt yok</p>
            <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">Makale ürettiğinizde kullanım kayıtları burada görünür.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                  <th className="px-6 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                    Tarih
                  </th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                    Olay
                  </th>
                  <th className="px-6 py-3 text-left font-medium text-slate-600 dark:text-slate-300">
                    Miktar
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr
                    key={e.id}
                    className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400">
                      {new Date(e.created_at).toLocaleString("tr-TR")}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          e.event_type === "article_generated"
                            ? "bg-accent-100 dark:bg-accent-900/30 text-accent-700 dark:text-accent-300"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {e.event_type === "article_generated" ? "📝" : "⚡"}
                        {e.event_type === "article_generated"
                          ? "Makale üretildi"
                          : "API çağrısı"}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400 font-medium">
                      {e.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
