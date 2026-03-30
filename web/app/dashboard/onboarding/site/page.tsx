"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";

export default function SiteOnboardingPage() {
  const router = useRouter();
  const tenant = useQuery(api.tenants.getBySlug, { slug: "default" });
  const createSite = useMutation(api.sites.create);
  const [step, setStep] = useState(1);
  const [domain, setDomain] = useState("");
  const [locale, setLocale] = useState("tr-TR");
  const [cmsType, setCmsType] = useState("wordpress");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant || !domain.trim()) return;
    setLoading(true);
    try {
      await createSite({
        domain: domain.trim().replace(/^https?:\/\//, "").replace(/\/$/, ""),
        locale,
        cmsType,
      });
      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      setLoading(false);
    }
  }

  return (
    <div className="p-6 max-w-lg mx-auto">
      <h1 className="text-2xl font-bold mb-6">Site Ekle</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        {step === 1 && (
          <>
            <div>
              <label className="block text-sm font-medium mb-1">Site adresi (domain)</label>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="blogim.com veya mysite.com"
                className="w-full border rounded px-3 py-2"
              />
              <p className="mt-1 text-xs text-slate-500">
                WordPress sitenizin adresi. https:// yazmanıza gerek yok.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              disabled={!domain.trim()}
              className="w-full py-2 bg-blue-600 text-white rounded disabled:opacity-50 disabled:cursor-not-allowed"
            >
              İleri
            </button>
          </>
        )}
        {step === 2 && (
          <>
            <div>
              <label className="block text-sm font-medium mb-1">Locale</label>
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                className="w-full border rounded px-3 py-2"
              >
                <option value="tr-TR">Türkçe</option>
                <option value="en-US">English</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">CMS Tipi</label>
              <select
                value={cmsType}
                onChange={(e) => setCmsType(e.target.value)}
                className="w-full border rounded px-3 py-2"
              >
                <option value="wordpress">WordPress</option>
                <option value="custom">Özel</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex-1 py-2 border rounded"
              >
                Geri
              </button>
              <button
                type="submit"
                disabled={loading || !tenant || !domain.trim()}
                className="flex-1 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
              >
                {loading ? "Kaydediliyor..." : tenant ? "Tamamla" : "Yükleniyor..."}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
