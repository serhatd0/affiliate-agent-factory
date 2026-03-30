import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-bold bg-gradient-to-r from-accent-500 to-accent-600 bg-clip-text text-transparent">
            Affiliate AI
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              href="/pricing"
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-sm font-medium transition-colors"
            >
              Fiyatlandırma
            </Link>
            <Link
              href="/dashboard"
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-sm font-medium transition-colors"
            >
              Dashboard
            </Link>
            <Link
              href="/blog"
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 text-sm font-medium transition-colors"
            >
              Blog
            </Link>
            <Link
              href="/pricing"
              className="btn-primary text-sm"
            >
              Ücretsiz Başla
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden">
          {/* Gradient Background */}
          <div className="absolute inset-0 bg-gradient-to-br from-accent-50/80 via-white to-purple-50/50 dark:from-slate-950 dark:via-slate-950 dark:to-accent-950/20" />
          {/* Decorative elements */}
          <div className="absolute inset-0" style={{
            backgroundImage:
              "radial-gradient(circle at 20% 50%, rgba(14, 165, 233, 0.12) 0%, transparent 50%), radial-gradient(circle at 80% 20%, rgba(168, 85, 247, 0.08) 0%, transparent 40%), radial-gradient(circle at 50% 80%, rgba(20, 184, 166, 0.06) 0%, transparent 40%)",
          }} />
          {/* Grid pattern */}
          <div className="absolute inset-0 opacity-[0.015] dark:opacity-[0.03]" style={{
            backgroundImage: "linear-gradient(rgba(0,0,0,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.1) 1px, transparent 1px)",
            backgroundSize: "60px 60px",
          }} />

          <div className="relative max-w-6xl mx-auto px-6 py-28 md:py-36">
            <div className="max-w-3xl">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent-100/80 dark:bg-accent-900/30 text-accent-700 dark:text-accent-300 text-xs font-semibold mb-8 backdrop-blur-sm border border-accent-200/50 dark:border-accent-700/30">
                <span className="w-2 h-2 rounded-full bg-accent-500 animate-pulse" />
                AI destekli içerik üretimi
              </div>

              <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-6 leading-[1.1]">
                AI ile affiliate{" "}
                <span className="bg-gradient-to-r from-accent-500 via-accent-400 to-purple-500 bg-clip-text text-transparent">
                  makaleler
                </span>{" "}
                üretin
              </h1>
              <p className="text-lg md:text-xl text-slate-600 dark:text-slate-400 mb-10 leading-relaxed max-w-2xl">
                Link ekleyin, yapay zeka SEO uyumlu makaleler üretsin. Kuyruk sistemi, WordPress entegrasyonu ve API ile ölçeklenebilir içerik üretimi.
              </p>
              <div className="flex flex-wrap gap-4">
                <Link
                  href="/pricing"
                  className="group inline-flex items-center gap-2 px-7 py-3.5 bg-gradient-to-r from-accent-500 to-accent-600 hover:from-accent-600 hover:to-accent-700 text-white rounded-xl font-semibold text-base shadow-lg shadow-accent-500/25 hover:shadow-xl hover:shadow-accent-500/30 transition-all duration-300"
                >
                  Ücretsiz Başla
                  <svg className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                  </svg>
                </Link>
                <Link href="/dashboard" className="inline-flex items-center gap-2 px-7 py-3.5 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-base hover:bg-white dark:hover:bg-slate-800 transition-all duration-300 text-slate-700 dark:text-slate-300">
                  Dashboard&apos;a Git
                </Link>
              </div>

              {/* Stats */}
              <div className="flex flex-wrap gap-8 mt-14">
                {[
                  { value: "10K+", label: "Üretilen Makale" },
                  { value: "5", label: "Plan Seçeneği" },
                  { value: "99.9%", label: "Uptime" },
                ].map((stat, i) => (
                  <div key={i}>
                    <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{stat.value}</p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="py-24 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-16">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent-600 dark:text-accent-400">Özellikler</span>
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mt-3 mb-4">
                İçerik üretimini{" "}
                <span className="bg-gradient-to-r from-accent-500 to-purple-500 bg-clip-text text-transparent">otomatikleştirin</span>
              </h2>
              <p className="text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
                Gelişmiş AI modelleri ile SEO uyumlu, kaliteli affiliate makaleleri dakikalar içinde üretin.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  icon: "🤖",
                  title: "AI Makale Üretimi",
                  desc: "Link ekleyin, yapay zeka SEO uyumlu makaleler üretsin. İnceleme, karşılaştırma, rehber formatları.",
                  gradient: "from-accent-500/10 to-accent-500/5"
                },
                {
                  icon: "🔗",
                  title: "Kuyruk Sistemi",
                  desc: "Link kuyruğa alın, toplu üretim. 1 linkten 10+ makale. Worker ile arka planda işlenir.",
                  gradient: "from-amber-500/10 to-amber-500/5"
                },
                {
                  icon: "📤",
                  title: "WordPress Entegrasyonu",
                  desc: "Makaleleri tek tıkla WordPress'e aktarın. REST API ile otomatik yayın.",
                  gradient: "from-emerald-500/10 to-emerald-500/5"
                },
                {
                  icon: "⚡",
                  title: "API Erişimi",
                  desc: "Public API ile makalelerinizi herhangi bir sitede yayınlayın. JSON formatında içerik dağıtımı.",
                  gradient: "from-purple-500/10 to-purple-500/5"
                },
                {
                  icon: "📊",
                  title: "Kullanım Takibi",
                  desc: "Plan limitlerinizi, makale üretimini ve API çağrılarını gerçek zamanlı izleyin.",
                  gradient: "from-pink-500/10 to-pink-500/5"
                },
                {
                  icon: "🌐",
                  title: "Multi-Site Desteği",
                  desc: "Birden fazla site yönetin. Her site için farklı WordPress bağlantısı ve permalink yapısı.",
                  gradient: "from-teal-500/10 to-teal-500/5"
                },
              ].map((feature, i) => (
                <div key={i} className="group card p-6 hover:shadow-lg hover:-translate-y-1 transition-all duration-300">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.gradient} dark:from-slate-800 dark:to-slate-800/50 flex items-center justify-center text-2xl mb-4 group-hover:scale-110 transition-transform duration-300`}>
                    {feature.icon}
                  </div>
                  <h3 className="font-semibold text-lg mb-2 text-slate-900 dark:text-white">{feature.title}</h3>
                  <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing Preview */}
        <section className="py-24 bg-white dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-14">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent-600 dark:text-accent-400">Fiyatlandırma</span>
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mt-3 mb-4">
                Basit ve şeffaf fiyatlandırma
              </h2>
              <p className="text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
                Ücretsiz başlayın, büyüdükçe ölçeklendirin. Gizli ücret yok.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              {/* Free */}
              <div className="card p-6 flex flex-col">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Free</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Sistemi keşfedin</p>
                <div className="mt-4 mb-5">
                  <span className="text-4xl font-extrabold text-slate-900 dark:text-white">$0</span>
                  <span className="text-sm text-slate-500">/ay</span>
                </div>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 flex-1">
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Ayda 5 makale</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> 1 site</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Temel AI modeli</li>
                </ul>
                <Link href="/pricing" className="mt-5 block w-full text-center py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                  Ücretsiz Başla
                </Link>
              </div>

              {/* Pro - Highlighted */}
              <div className="relative card p-6 flex flex-col border-accent-400/50 dark:border-accent-500/40 bg-gradient-to-b from-white to-accent-50/30 dark:from-slate-900 dark:to-accent-950/20 shadow-lg shadow-accent-500/10 ring-1 ring-accent-400/20">
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="px-3 py-1 rounded-full bg-gradient-to-r from-accent-500 to-purple-500 text-white text-xs font-bold shadow-md">
                    ⭐ Popüler
                  </span>
                </div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white pt-1">Pro</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Büyüyen ekipler için</p>
                <div className="mt-4 mb-5">
                  <span className="text-4xl font-extrabold text-slate-900 dark:text-white">$79</span>
                  <span className="text-sm text-slate-500">/ay</span>
                </div>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 flex-1">
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Ayda 200 makale</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> 5 site</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> API erişimi</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Gelişmiş SEO</li>
                </ul>
                <Link href="/pricing" className="mt-5 block w-full text-center py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-accent-500 to-accent-600 hover:from-accent-600 hover:to-accent-700 text-white shadow-md shadow-accent-500/25 transition-all">
                  Hemen Başla
                </Link>
              </div>

              {/* Business */}
              <div className="card p-6 flex flex-col">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Business</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Ölçeklenebilir operasyonlar</p>
                <div className="mt-4 mb-5">
                  <span className="text-4xl font-extrabold text-slate-900 dark:text-white">$199</span>
                  <span className="text-sm text-slate-500">/ay</span>
                </div>
                <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400 flex-1">
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Ayda 500 makale</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> 10 site</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Toplu işleme</li>
                  <li className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Özel webhook</li>
                </ul>
                <Link href="/pricing" className="mt-5 block w-full text-center py-2.5 rounded-xl text-sm font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors shadow-sm">
                  Hemen Başla
                </Link>
              </div>
            </div>

            <div className="text-center mt-8">
              <Link href="/pricing" className="inline-flex items-center gap-1 text-sm font-medium text-accent-600 dark:text-accent-400 hover:text-accent-700 dark:hover:text-accent-300 transition-colors">
                Tüm planları karşılaştır
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                </svg>
              </Link>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-24 border-t border-slate-200 dark:border-slate-800">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center mb-14">
              <span className="text-xs font-semibold uppercase tracking-wider text-accent-600 dark:text-accent-400">Nasıl Çalışır</span>
              <h2 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mt-3">
                3 adımda başlayın
              </h2>
            </div>
            <div className="grid md:grid-cols-3 gap-8">
              {[
                { step: "01", title: "Link Ekleyin", desc: "Ürün veya kategori linkini yapıştırın. AI keyword ve affiliate linkleri hazırlar." },
                { step: "02", title: "AI Üretsin", desc: "Yapay zeka SEO uyumlu makale üretir. İnceleme, karşılaştırma, rehber formatları." },
                { step: "03", title: "Yayınlayın", desc: "WordPress'e aktarın veya API ile dağıtın. Otomatik ya da tek tıkla." },
              ].map((s, i) => (
                <div key={i} className="relative text-center">
                  <div className="text-6xl font-extrabold text-slate-100 dark:text-slate-800 mb-4">{s.step}</div>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-white mb-2">{s.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="relative py-20 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-accent-600 to-purple-600 dark:from-accent-700 dark:to-purple-700" />
          <div className="absolute inset-0" style={{
            backgroundImage: "radial-gradient(circle at 30% 50%, rgba(255,255,255,0.1) 0%, transparent 50%), radial-gradient(circle at 70% 50%, rgba(255,255,255,0.05) 0%, transparent 40%)",
          }} />
          <div className="relative max-w-6xl mx-auto px-6 text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Hemen başlayın
            </h2>
            <p className="text-lg text-white/80 mb-8 max-w-xl mx-auto">
              Ücretsiz plan ile sistemi keşfedin. Kredi kartı gerekmez.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link
                href="/pricing"
                className="inline-flex items-center gap-2 px-8 py-3.5 bg-white text-accent-600 rounded-xl font-semibold text-base hover:bg-slate-50 transition-all shadow-lg"
              >
                Ücretsiz Başla
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clipRule="evenodd" />
                </svg>
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-8 py-3.5 border-2 border-white/30 text-white rounded-xl font-semibold text-base hover:bg-white/10 transition-all"
              >
                Dashboard
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 py-10">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <span className="text-sm text-slate-500 dark:text-slate-400">
              © 2026 Affiliate AI — AI-powered affiliate content generation
            </span>
            <div className="flex items-center gap-6">
              <Link href="/pricing" className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                Fiyatlandırma
              </Link>
              <Link href="/dashboard" className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                Dashboard
              </Link>
              <Link href="/blog" className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors">
                Blog
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
