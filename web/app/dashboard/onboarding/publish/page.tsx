"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

export default function PublishOnboardingPage() {
  const router = useRouter();
  const sitesData = useQuery(api.sites.listByTenant, { tenantId: "default" });
  const sites = sitesData ?? [];
  const [siteId, setSiteId] = useState<Id<"sites"> | null>(null);
  const [type, setType] = useState<"wordpress" | "webhook" | "custom_api">("wordpress");
  const [endpoint, setEndpoint] = useState("");
  const [wpUsername, setWpUsername] = useState("");
  const [wpAppPassword, setWpAppPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const createTarget = useMutation(api.publishTargets.create);

  useEffect(() => {
    if (sites.length > 0 && !siteId) setSiteId(sites[0]._id);
  }, [sites, siteId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!siteId) return;
    if (type === "wordpress" && (!endpoint.trim() || !wpUsername.trim() || !wpAppPassword.trim())) return;
    setLoading(true);
    try {
      const endpointVal = endpoint.trim() || (type === "wordpress" ? "https://example.com" : "https://example.com/webhook");
      const config = type === "wordpress"
        ? JSON.stringify({ user: wpUsername.trim(), appPassword: wpAppPassword.trim() })
        : undefined;
      await createTarget({
        siteId,
        type,
        endpoint: endpointVal,
        config,
      });
      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  const sitesLoading = sitesData === undefined;
  if (sitesLoading) {
    return (
      <div className="p-6 max-w-lg mx-auto">
        <h1 className="text-2xl font-bold mb-6">Yayın Hedefi Ekle</h1>
        <p>Yükleniyor...</p>
      </div>
    );
  }
  if (sites.length === 0) {
    return (
      <div className="p-6 max-w-lg mx-auto">
        <h1 className="text-2xl font-bold mb-6">Yayın Hedefi Ekle</h1>
        <p className="text-slate-600 dark:text-slate-400 mb-4">
          Önce bir site eklemeniz gerekiyor.
        </p>
        <a
          href="/dashboard/onboarding/site"
          className="inline-flex py-2 px-4 bg-accent-600 text-white rounded-lg hover:bg-accent-700"
        >
          Site Ekle
        </a>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-6">Yayın Hedefi Ekle</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Site</label>
          <select
            value={siteId ?? ""}
            onChange={(e) => setSiteId(e.target.value as Id<"sites">)}
            className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800"
          >
            {sites.map((s) => (
              <option key={s._id} value={s._id}>
                {s.domain}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Tip</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as "wordpress" | "webhook" | "custom_api")}
            className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800"
          >
            <option value="wordpress">WordPress</option>
            <option value="webhook">Webhook</option>
            <option value="custom_api">Özel API</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">
            {type === "wordpress" ? "WordPress site adresi" : "Endpoint"}
          </label>
          <input
            type="url"
            value={endpoint}
            onChange={(e) => setEndpoint(e.target.value)}
            placeholder={type === "wordpress" ? "https://yoursite.com" : "https://example.com/webhook"}
            className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800"
          />
          {type === "wordpress" && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Sitenizin ana adresi (örn. https://blogim.com). /wp-json otomatik eklenir.
            </p>
          )}
        </div>
        {type === "wordpress" && (
          <>
            <div>
              <label className="block text-sm font-medium mb-1">WordPress kullanıcı adı</label>
              <input
                type="text"
                value={wpUsername}
                onChange={(e) => setWpUsername(e.target.value)}
                placeholder="admin"
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Uygulama şifresi</label>
              <input
                type="password"
                value={wpAppPassword}
                onChange={(e) => setWpAppPassword(e.target.value)}
                placeholder="xxxx xxxx xxxx xxxx"
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-2 bg-white dark:bg-slate-800"
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                WordPress → Kullanıcılar → Profiliniz → Uygulama Şifreleri
              </p>
            </div>
          </>
        )}
        <div className="flex gap-2 pt-4">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="flex-1 py-2 border border-slate-300 dark:border-slate-600 rounded-lg"
          >
            Atla
          </button>
          <button
            type="submit"
            disabled={
              loading ||
              (type === "wordpress" && (!endpoint.trim() || !wpUsername.trim() || !wpAppPassword.trim()))
            }
            className="flex-1 py-2 bg-accent-600 text-white rounded-lg hover:bg-accent-700 disabled:opacity-50"
          >
            {loading ? "Kaydediliyor..." : "Tamamla"}
          </button>
        </div>
      </form>
    </div>
  );
}
