"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

export default function SettingsPage() {
  const sitesData = useQuery(api.sites.listByTenant, { tenantId: "default" });
  const sites = sitesData ?? [];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Ayarlar</h1>
      <section className="rounded-lg border border-gray-200 dark:border-gray-800 p-6 bg-white dark:bg-gray-900/50">
        <h2 className="text-lg font-semibold mb-4">API Yapılandırması</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          API anahtarları ve model ayarları proje kökündeki{" "}
          <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">.env</code>{" "}
          dosyasından okunur.
        </p>
        <ul className="mt-4 text-sm text-gray-600 dark:text-gray-400 space-y-1">
          <li>
            <code>OPENAI_API_KEY</code> — Workflow için gerekli
          </li>
          <li>
            <code>OPENAI_MODEL</code> — Model adı (varsayılan: gpt-4o-mini)
          </li>
          <li>
            <code>OPENAI_BASE_URL</code> — Opsiyonel, OpenRouter vb. için
          </li>
        </ul>
      </section>

      <section className="rounded-lg border border-gray-200 dark:border-gray-800 p-6 bg-white dark:bg-gray-900/50">
        <h2 className="text-lg font-semibold mb-4">WordPress Bağlantıları</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
          Makaleleri kendi WordPress sitenize aktarmak için bağlantı ekleyin.
          Her kullanıcı kendi WordPress URL, kullanıcı adı ve uygulama şifresini
          girer — .env kullanılmaz.
        </p>
        {sites.length === 0 ? (
          <div className="space-y-2">
            <p className="text-sm text-amber-600 dark:text-amber-400">
              Önce bir site ekleyin, sonra WordPress bağlantısı ekleyebilirsiniz.
            </p>
            <Link
              href="/dashboard/onboarding/site"
              className="inline-flex py-2 px-4 bg-accent-600 text-white rounded-lg hover:bg-accent-700 text-sm font-medium"
            >
              Site Ekle
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <Link
              href="/dashboard/onboarding/publish"
              className="inline-flex py-2 px-4 bg-accent-600 text-white rounded-lg hover:bg-accent-700 text-sm font-medium"
            >
              WordPress Bağlantısı Ekle
            </Link>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              WordPress → Kullanıcılar → Profiliniz → Uygulama Şifreleri bölümünden
              uygulama şifresi oluşturun.
            </p>
          </div>
        )}
      </section>

      <section className="rounded-lg border border-gray-200 dark:border-gray-800 p-6 bg-white dark:bg-gray-900/50">
        <h2 className="text-lg font-semibold mb-4">Permalink Kuralı</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Tarih bazlı permalink kullanmayın. Önerilen:
        </p>
        <ul className="mt-2 text-sm text-gray-600 dark:text-gray-400 space-y-1">
          <li>
            <code className="bg-green-100 dark:bg-green-900/30 px-1 rounded">/post-name</code> — iyi
          </li>
          <li>
            <code className="bg-green-100 dark:bg-green-900/30 px-1 rounded">/category/post-name</code> — iyi
          </li>
          <li>
            <code className="bg-red-100 dark:bg-red-900/30 px-1 rounded">/2026/03/17/post-name</code> — kaçının
          </li>
        </ul>
        <p className="mt-2 text-xs text-gray-500">
          Sites tablosunda <code>permalink_mode</code> alanı: post-name veya category/post-name.
        </p>
      </section>
    </div>
  );
}
