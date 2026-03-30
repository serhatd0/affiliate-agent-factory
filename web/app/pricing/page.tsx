"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface PlanInfo {
  id: string;
  name: string;
  price: number;
  description: string;
  features: string[];
  popular?: boolean;
  limits: {
    articles_per_month: number;
    sites_per_tenant: number;
    api_enabled: boolean;
  };
  is_current: boolean;
  can_upgrade: boolean;
}

export default function PricingPage() {
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [currentPlan, setCurrentPlan] = useState<string>("free");
  const [tenantId, setTenantId] = useState<string>("default");
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [annual, setAnnual] = useState(false);

  useEffect(() => {
    fetch("/api/tenant/plan")
      .then((res) => res.json())
      .then((data) => {
        setPlans(data.all_plans ?? []);
        setCurrentPlan(data.plan ?? "free");
        setTenantId(data.tenant_id ?? "default");
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function handleUpgrade(planId: string) {
    const planMeta = plans.find((p) => p.id === planId);
    if (!planMeta || planMeta.price <= 0) {
      if (planMeta?.price === 0) {
        setToast({ message: "Ücretsiz plan zaten aktif.", type: "success" });
        setTimeout(() => setToast(null), 3000);
      }
      return;
    }
    setUpgrading(planId);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planId,
          tenant_id: tenantId,
          success_url: `${typeof window !== "undefined" ? window.location.origin : ""}/dashboard/billing?success=1`,
          cancel_url: `${typeof window !== "undefined" ? window.location.origin : ""}/pricing`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
        return;
      }
      setToast({ message: data.error || "Ödeme sayfasına yönlendirilemedi", type: "error" });
    } catch {
      setToast({ message: "İstek başarısız", type: "error" });
    } finally {
      setUpgrading(null);
      setTimeout(() => setToast(null), 4000);
    }
  }

  function getIdx(id: string) {
    return ["free", "starter", "pro", "business", "enterprise"].indexOf(id);
  }

  function formatPrice(price: number) {
    if (price === 0) return "Ücretsiz";
    if (price < 0) return "Özel";
    const p = annual ? Math.round(price * 0.8) : price;
    return `$${p}`;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
            <Link href="/" className="text-xl font-bold bg-gradient-to-r from-accent-500 to-accent-600 bg-clip-text text-transparent">
              Affiliate AI
            </Link>
          </div>
        </header>
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-pulse text-slate-500">Yükleniyor...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold bg-gradient-to-r from-accent-500 to-accent-600 bg-clip-text text-transparent">
            Affiliate AI
          </Link>
          <nav className="flex items-center gap-3">
            <Link href="/dashboard" className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-sm font-medium transition-colors">
              Dashboard
            </Link>
            <Link href="/dashboard" className="btn-primary text-sm">
              Başla
            </Link>
          </nav>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className={`fixed top-6 right-6 z-50 px-5 py-3 rounded-xl shadow-2xl text-sm font-medium animate-slide-in backdrop-blur-sm border ${
          toast.type === "success"
            ? "bg-emerald-500/90 text-white border-emerald-400/50"
            : "bg-red-500/90 text-white border-red-400/50"
        }`}>
          {toast.type === "success" ? "✅" : "❌"} {toast.message}
        </div>
      )}

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-accent-500/5 via-transparent to-purple-500/5 dark:from-accent-500/10 dark:to-purple-500/10" />
          <div className="absolute inset-0" style={{
            backgroundImage: "radial-gradient(circle at 30% 20%, rgba(14, 165, 233, 0.08) 0%, transparent 50%), radial-gradient(circle at 70% 80%, rgba(168, 85, 247, 0.06) 0%, transparent 50%)"
          }} />
          <div className="relative max-w-6xl mx-auto px-6 pt-16 pb-12 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent-100/80 dark:bg-accent-900/30 text-accent-700 dark:text-accent-300 text-xs font-semibold mb-6 backdrop-blur-sm border border-accent-200/50 dark:border-accent-700/30">
              <span className="w-2 h-2 rounded-full bg-accent-500 animate-pulse" />
              Planınızı seçin
            </div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
              İhtiyacınıza uygun{" "}
              <span className="bg-gradient-to-r from-accent-500 to-purple-500 bg-clip-text text-transparent">
                planı seçin
              </span>
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400 mb-8 max-w-2xl mx-auto">
              Ücretsiz başlayın, büyüdükçe ölçeklendirin. Tüm planlar AI makale üretimi, SEO optimizasyonu ve WordPress entegrasyonu içerir.
            </p>

            {/* Toggle */}
            <div className="inline-flex items-center gap-4 p-1.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 shadow-sm">
              <button
                onClick={() => setAnnual(false)}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                  !annual
                    ? "bg-accent-500 text-white shadow-md shadow-accent-500/25"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                Aylık
              </button>
              <button
                onClick={() => setAnnual(true)}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all duration-300 flex items-center gap-2 ${
                  annual
                    ? "bg-accent-500 text-white shadow-md shadow-accent-500/25"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                Yıllık
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold">
                  %20 İndirim
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Pricing Cards */}
        <section className="max-w-7xl mx-auto px-6 pb-20 -mt-2">
          <div className="grid md:grid-cols-3 lg:grid-cols-5 gap-5">
            {plans.map((plan) => {
              const isCurrent = plan.id === currentPlan;
              const isPopular = plan.popular;
              const isDisabled = !plan.can_upgrade && !isCurrent;

              return (
                <div
                  key={plan.id}
                  className={`relative flex flex-col rounded-2xl border transition-all duration-300 hover:scale-[1.02] hover:shadow-xl ${
                    isPopular
                      ? "border-accent-400/50 dark:border-accent-500/40 bg-gradient-to-b from-white to-accent-50/30 dark:from-slate-900 dark:to-accent-950/20 shadow-lg shadow-accent-500/10 ring-1 ring-accent-400/20"
                      : isCurrent
                      ? "border-emerald-400/50 dark:border-emerald-500/40 bg-white dark:bg-slate-900 shadow-md"
                      : "border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900/80 shadow-sm"
                  }`}
                >
                  {/* Popular badge */}
                  {isPopular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
                      <span className="px-4 py-1 rounded-full bg-gradient-to-r from-accent-500 to-purple-500 text-white text-xs font-bold shadow-md shadow-accent-500/30">
                        ⭐ En Popüler
                      </span>
                    </div>
                  )}

                  {/* Current badge */}
                  {isCurrent && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
                      <span className="px-4 py-1 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs font-bold shadow-md shadow-emerald-500/30">
                        ✓ Mevcut Plan
                      </span>
                    </div>
                  )}

                  <div className="p-6 flex-1 flex flex-col">
                    {/* Plan header */}
                    <div className="mb-5 pt-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">{plan.name}</h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{plan.description}</p>
                    </div>

                    {/* Price */}
                    <div className="mb-6">
                      <div className="flex items-baseline gap-1">
                        <span className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                          {formatPrice(plan.price)}
                        </span>
                        {plan.price > 0 && (
                          <span className="text-sm text-slate-500 dark:text-slate-400 font-medium">/ay</span>
                        )}
                      </div>
                      {annual && plan.price > 0 && (
                        <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                          Yıllık faturalandırma ile ${Math.round(plan.price * 0.8 * 12)}/yıl
                        </p>
                      )}
                    </div>

                    {/* Limits badges */}
                    <div className="flex flex-wrap gap-2 mb-5">
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                        📝 {plan.limits.articles_per_month < 0 ? "Sınırsız" : `${plan.limits.articles_per_month}`} makale/ay
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                        🌐 {plan.limits.sites_per_tenant} site
                      </span>
                      {plan.limits.api_enabled && (
                        <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-accent-100 dark:bg-accent-900/30 text-accent-700 dark:text-accent-300 font-medium">
                          ⚡ API
                        </span>
                      )}
                    </div>

                    {/* Features */}
                    <ul className="space-y-2.5 mb-6 flex-1">
                      {plan.features.map((f, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-400">
                          <svg className="w-4 h-4 mt-0.5 text-emerald-500 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                          {f}
                        </li>
                      ))}
                    </ul>

                    {/* CTA Button */}
                    <div className="mt-auto">
                      {isCurrent ? (
                        <div className="w-full py-2.5 rounded-xl text-center text-sm font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50">
                          Mevcut Planınız
                        </div>
                      ) : plan.price < 0 ? (
                        <button className="w-full py-2.5 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 transition-all">
                          İletişime Geçin
                        </button>
                      ) : isDisabled ? (
                        <div className="w-full py-2.5 rounded-xl text-center text-sm font-medium text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/50 cursor-default">
                          Mevcut planınızda
                        </div>
                      ) : (
                        <button
                          onClick={() => handleUpgrade(plan.id)}
                          disabled={!!upgrading}
                          className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all duration-300 disabled:opacity-50 ${
                            isPopular
                              ? "bg-gradient-to-r from-accent-500 to-accent-600 hover:from-accent-600 hover:to-accent-700 text-white shadow-md shadow-accent-500/25 hover:shadow-lg hover:shadow-accent-500/30"
                              : "bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 shadow-sm"
                          }`}
                        >
                          {upgrading === plan.id ? (
                            <span className="flex items-center justify-center gap-2">
                              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                              </svg>
                              Güncelleniyor...
                            </span>
                          ) : (
                            `${plan.price === 0 ? "Ücretsiz Başla" : "Yükselt"}`
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Comparison Table */}
        <section className="max-w-6xl mx-auto px-6 pb-20">
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-8 text-center">
            Plan Karşılaştırması
          </h2>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                    <th className="px-6 py-4 text-left font-semibold text-slate-700 dark:text-slate-300">Özellik</th>
                    {plans.map((p) => (
                      <th key={p.id} className={`px-4 py-4 text-center font-semibold ${p.id === currentPlan ? "text-accent-600 dark:text-accent-400" : "text-slate-700 dark:text-slate-300"}`}>
                        {p.name}
                        {p.id === currentPlan && <span className="block text-[10px] text-emerald-500 mt-0.5">✓ Mevcut</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400 font-medium">Aylık makale</td>
                    {plans.map((p) => (
                      <td key={p.id} className="px-4 py-3 text-center text-slate-700 dark:text-slate-300 font-semibold">
                        {p.limits.articles_per_month < 0 ? "∞" : p.limits.articles_per_month}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400 font-medium">Site sayısı</td>
                    {plans.map((p) => (
                      <td key={p.id} className="px-4 py-3 text-center text-slate-700 dark:text-slate-300 font-semibold">
                        {p.limits.sites_per_tenant}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400 font-medium">API erişimi</td>
                    {plans.map((p) => (
                      <td key={p.id} className="px-4 py-3 text-center">
                        {p.limits.api_enabled ? (
                          <span className="text-emerald-500">✓</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr className="border-b border-slate-100 dark:border-slate-800">
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400 font-medium">WordPress</td>
                    {plans.map((p) => (
                      <td key={p.id} className="px-4 py-3 text-center">
                        {p.id === "free" ? <span className="text-slate-400">—</span> : <span className="text-emerald-500">✓</span>}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-6 py-3 text-slate-600 dark:text-slate-400 font-medium">Fiyat</td>
                    {plans.map((p) => (
                      <td key={p.id} className="px-4 py-3 text-center font-bold text-slate-900 dark:text-white">
                        {formatPrice(p.price)}{p.price > 0 ? "/ay" : ""}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-16 bg-white dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-3xl mx-auto px-6">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-8 text-center">
              Sıkça Sorulan Sorular
            </h2>
            <div className="space-y-4">
              {[
                { q: "Plan değişikliği anında mı gerçekleşir?", a: "Evet, plan değişikliği anında geçerli olur. Yeni limitler hemen aktif hale gelir." },
                { q: "Alt plana geçebilir miyim?", a: "Evet, istediğiniz zaman alt plana geçebilirsiniz. Kalan kullanımınız korunur." },
                { q: "Ödeme nasıl yapılır?", a: "Şu anda planlar test modunda çalışmaktadır. Ödeme entegrasyonu yakında eklenecektir." },
                { q: "Enterprise plan için nasıl iletişime geçerim?", a: "İletişim sayfamızdan veya support@affiliate-ai.com adresinden bize ulaşabilirsiniz." },
              ].map((faq, i) => (
                <div key={i} className="card p-5">
                  <h3 className="font-semibold text-slate-900 dark:text-white text-sm mb-2">{faq.q}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-6xl mx-auto px-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Affiliate AI — AI-powered affiliate content generation
        </div>
      </footer>
    </div>
  );
}
