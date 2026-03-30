"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import TenantSwitcher from "@/components/TenantSwitcher";

const navItems = [
  { href: "/dashboard", label: "Genel Bakış", icon: "📊" },
  { href: "/dashboard/queue", label: "Link Kuyruğu", icon: "🔗" },
  { href: "/dashboard/dlq", label: "DLQ", icon: "⚠️" },
  { href: "/dashboard/outputs", label: "Makaleler", icon: "📝" },
  { href: "/dashboard/billing", label: "Kullanım & Plan", icon: "📈" },
  { href: "/dashboard/api", label: "API", icon: "⚡" },
  { href: "/dashboard/api-keys", label: "API Anahtarları", icon: "🔑" },
  { href: "/dashboard/settings", label: "Ayarlar", icon: "⚙️" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50">
        <div className="sticky top-0 flex flex-col h-screen">
          <div className="flex items-center justify-between px-6 py-5 border-b border-slate-200 dark:border-slate-800">
            <Link href="/dashboard" className="flex items-center gap-2">
              <span className="text-xl font-bold bg-gradient-to-r from-accent-500 to-accent-600 bg-clip-text text-transparent">
                Affiliate AI
              </span>
            </Link>
            <TenantSwitcher />
          </div>
          <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
            {navItems.map((item) => {
              const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-accent-50 dark:bg-accent-900/20 text-accent-600 dark:text-accent-400"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <span className="text-base">{item.icon}</span>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Plan upgrade CTA in sidebar */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800">
            <Link
              href="/pricing"
              className="flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-accent-50 to-purple-50 dark:from-accent-900/20 dark:to-purple-900/20 text-accent-700 dark:text-accent-300 border border-accent-200/50 dark:border-accent-700/30 hover:from-accent-100 hover:to-purple-100 dark:hover:from-accent-900/30 dark:hover:to-purple-900/30 transition-all"
            >
              <span className="text-base">💎</span>
              Planları Görüntüle
            </Link>
          </div>

          <div className="p-3 pt-0">
            <Link
              href="/blog"
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <span>📖</span>
              Blog
            </Link>
          </div>
        </div>
      </aside>
      <main className="flex-1 overflow-auto">
        <div className="max-w-5xl mx-auto px-6 py-8">{children}</div>
      </main>
    </div>
  );
}
