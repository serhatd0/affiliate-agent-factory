"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

interface Tenant {
  id: string | null;
  slug: string;
  name: string;
}

export default function TenantSwitcher() {
  const router = useRouter();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [current, setCurrent] = useState<string>("default");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetch("/api/tenant/list")
      .then((r) => r.json())
      .then((data) => {
        const list = data.tenants ?? [];
        setTenants(list);
        if (list.length > 0) {
          const slug = typeof document !== "undefined"
            ? document.cookie
                .split("; ")
                .find((c) => c.startsWith("tenant_id="))
                ?.split("=")[1] ?? list[0].slug
            : list[0].slug;
          setCurrent(slug);
        }
      })
      .catch(() => {});
  }, []);

  if (tenants.length <= 1) return null;

  async function handleSelect(slug: string) {
    setCurrent(slug);
    setOpen(false);
    await fetch("/api/tenant/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tenant_id: slug }),
    });
    router.refresh();
  }

  const currentTenant = tenants.find((t) => t.slug === current) ?? tenants[0];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
      >
        <span className="text-base">🏢</span>
        {currentTenant?.name ?? "Tenant"}
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 z-20 min-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1">
            {tenants.map((t) => (
              <button
                key={t.slug}
                type="button"
                onClick={() => handleSelect(t.slug)}
                className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 ${
                  t.slug === current ? "text-accent-600 dark:text-accent-400 font-medium" : "text-slate-700 dark:text-slate-300"
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
