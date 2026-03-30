<p align="center">
  <img src="web/public/banner.png" alt="Affiliate AI Banner" width="100%" />
</p>

<h1 align="center">Affiliate AI</h1>

<p align="center">
  <strong>AI-Powered Affiliate Content Factory</strong><br/>
  Link ekleyin → AI makale üretsin → WordPress'e yayınlayın
</p>

<p align="center">
  <a href="#features"><img src="https://img.shields.io/badge/AI-GPT--4o-blueviolet?style=for-the-badge&logo=openai&logoColor=white" alt="AI" /></a>
  <a href="#tech-stack"><img src="https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" /></a>
  <a href="#tech-stack"><img src="https://img.shields.io/badge/Convex-Backend-ff6b35?style=for-the-badge&logo=convex&logoColor=white" alt="Convex" /></a>
  <a href="#tech-stack"><img src="https://img.shields.io/badge/TypeScript-5.x-3178c6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /></a>
  <a href="#wordpress-integration"><img src="https://img.shields.io/badge/WordPress-REST API-21759b?style=for-the-badge&logo=wordpress&logoColor=white" alt="WordPress" /></a>
</p>

---

## 📋 İçindekiler

- [Genel Bakış](#-genel-bakış)
- [Özellikler](#-özellikler)
- [Mimari](#-mimari)
- [Tech Stack](#-tech-stack)
- [Kurulum](#-kurulum)
- [**Projeyi Çalıştırma**](#️-projeyi-çalıştırma) ⬅️
- [Kullanım](#-kullanım)
- [Proje Yapısı](#-proje-yapısı)
- [API Referansı](#-api-referansı)
- [Planlar & Fiyatlandırma](#-planlar--fiyatlandırma)
- [Katkıda Bulunma](#-katkıda-bulunma)
- [Lisans](#-lisans)

---

## 🎯 Genel Bakış

**Affiliate AI**, bir URL'den yola çıkarak SEO uyumlu affiliate makaleler üreten, çok ajanlı yapay zeka sistemidir. SaaS mimarisi ile multi-tenant, kuyruk tabanlı ve API-driven bir platform olarak tasarlanmıştır.

```
URL girin → AI araştırır → SEO planlar → Ürünleri doğrular → Yazar → İnceler → Yayınlar
```

---

## ✨ Özellikler

### 🤖 AI İçerik Üretimi
- **6-aşamalı AI pipeline**: Research → SEO → Product Grounding → Writing → Review → Publish
- GPT-4o / GPT-4o-mini desteği (OpenRouter ile 100+ model)
- İnceleme, karşılaştırma ve rehber formatlarında makale üretimi
- Ürün doğrulama ve sahte model tespit koruması

### 📊 SaaS Dashboard
- Gerçek zamanlı iş takibi ve analitik
- Plan bazlı limit yönetimi
- Kullanıcı onboarding akışı
- Kuyruk yönetimi ve iş durumu izleme

### 🔗 Kuyruk Sistemi
- Link kuyruğa alın, toplu üretim başlatın
- 1 linkten 10+ makale üretimi (Content Clustering)
- Worker ile arka planda işleme
- Dead Letter Queue (DLQ) ile hata yönetimi

### 📤 WordPress Entegrasyonu
- Tek tıkla WordPress'e aktarım
- REST API + Application Passwords ile güvenli bağlantı
- Permalink yapısı optimizasyonu
- Çoklu site desteği

### ⚡ Public API
- JSON formatında içerik dağıtımı
- API key yönetimi
- Harici siteler için entegrasyon desteği

### 💳 Monetization
- Stripe entegrasyonu ile abonelik yönetimi
- 5 farklı plan (Free → Enterprise)
- Kullanım bazlı faturalandırma

---

## 🏗 Mimari

```
┌─────────────────────────────────────────────────────────┐
│                     Next.js Web App                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐ │
│  │ Dashboard │  │  Queue   │  │ Billing  │  │  Blog   │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬────┘ │
│       │              │             │              │      │
│       └──────────────┼─────────────┼──────────────┘      │
│                      │             │                     │
│              ┌───────▼─────────────▼──────┐              │
│              │      Convex Backend        │              │
│              │   (Real-time Database)     │              │
│              └───────────┬────────────────┘              │
└──────────────────────────┼──────────────────────────────┘
                           │
              ┌────────────▼────────────┐
              │     Queue Worker        │
              │  ┌────────────────────┐ │
              │  │  AI Agent Pipeline │ │
              │  │                    │ │
              │  │ Researcher         │ │
              │  │   ↓                │ │
              │  │ SEO Strategist     │ │
              │  │   ↓                │ │
              │  │ Product Grounder   │ │
              │  │   ↓                │ │
              │  │ Writer             │ │
              │  │   ↓                │ │
              │  │ Reviewer           │ │
              │  │   ↓                │ │
              │  │ Publisher          │ │
              │  └────────────────────┘ │
              └────────────┬────────────┘
                           │
              ┌────────────▼────────────┐
              │   Publishing Targets    │
              │  ┌──────┐  ┌─────────┐  │
              │  │  WP  │  │   API   │  │
              │  └──────┘  └─────────┘  │
              └─────────────────────────┘
```

### Agent Pipeline

| Sıra | Agent | Görevi |
|------|-------|--------|
| 1 | **Researcher** | Kaynak URL'den veri çeker, analiz eder |
| 2 | **SEO Strategist** | Anahtar kelime planı, başlık ve meta açıklama oluşturur |
| 3 | **Product Grounder** | Ürünleri doğrular, sahte model isimlerini tespit eder |
| 4 | **Writer** | SEO uyumlu, uzun formatlı makale yazar |
| 5 | **Reviewer** | Kalite kontrolü, SEO uyumu, bağlantı geçerliliği denetler |
| 6 | **Publisher** | WordPress veya API üzerinden yayın hazırlar |

---

## 🛠 Tech Stack

| Katman | Teknoloji |
|--------|-----------|
| **Frontend** | Next.js 14, React 18, Tailwind CSS |
| **Backend** | Convex (real-time database + serverless functions) |
| **AI Engine** | OpenAI GPT-4o / GPT-4o-mini, Zod validation |
| **Auth** | jose JWT + httpOnly cookies |
| **Payments** | Stripe (subscriptions + webhooks) |
| **Worker** | Node.js + tsx (TypeScript execution) |
| **CMS** | WordPress REST API |
| **Validation** | Zod + JSON Schema + custom publish guards |

---

## 🚀 Kurulum

### Gereksinimler

- **Node.js** 18+ ([indir](https://nodejs.org))
- **npm** 9+
- **OpenAI API anahtarı** ([al](https://platform.openai.com/api-keys))
- **Convex hesabı** (ücretsiz — [convex.dev](https://convex.dev))
- **Stripe hesabı** (opsiyonel, ödeme sistemi için — [stripe.com](https://stripe.com))

### 1. Repo'yu Klonlayın

```bash
git clone https://github.com/serhatd0/affiliate-agent-factory.git
cd affiliate-agent-factory
```

### 2. Bağımlılıkları Yükleyin

```bash
# Kök bağımlılıklar (AI Engine + Worker)
npm install

# Web bağımlılıkları (Dashboard + Blog)
cd web && npm install && cd ..
```

### 3. Environment Dosyalarını Ayarlayın

```bash
# Kök dizin (.env)
cp .env.example .env

# Web dizini (web/.env.local)
cp web/.env.example web/.env.local
```

**Kök `.env` dosyasını düzenleyin** (AI Engine + Worker için):
```env
# Zorunlu
CONVEX_URL=https://your-project.eu-west-1.convex.cloud
OPENAI_API_KEY=sk-your-api-key-here
OPENAI_MODEL=gpt-4o-mini

# Opsiyonel — OpenRouter kullanmak isterseniz
# OPENAI_BASE_URL=https://openrouter.ai/api/v1
# OPENAI_API_KEY=sk-or-v1-...
# OPENAI_MODEL=openai/gpt-4o-mini

# Opsiyonel — WordPress aktarımı
# WP_SITE_URL=https://siteniz.com
# WP_USERNAME=admin
# WP_APP_PASSWORD=xxxx xxxx xxxx xxxx
```

**`web/.env.local` dosyasını düzenleyin** (Next.js uygulaması için):
```env
# Convex (npx convex dev çalıştırınca otomatik eklenir)
CONVEX_DEPLOYMENT=dev:your-project-id
NEXT_PUBLIC_CONVEX_URL=https://your-project.eu-west-1.convex.cloud

# Auth (min 32 karakter — production'da güçlü bir değer kullanın)
AUTH_SECRET=your-secret-change-in-production-min-32-chars

# Stripe (opsiyonel — ödeme sistemi için)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=http://localhost:3002
```

> ⚠️ **Önemli:** Kök `.env`'deki `CONVEX_URL` ile `web/.env.local`'daki `NEXT_PUBLIC_CONVEX_URL` **aynı** Convex deployment URL'sine işaret etmelidir.

### 4. Convex'i Başlatın

```bash
# Proje kökünden
npm run convex:dev
# veya: cd web && npx convex dev
```

İlk çalıştırmada Convex CLI sizi proje oluşturma/bağlama adımlarında yönlendirir.

### 5. Varsayılan Verileri Yükleyin (İlk Kurulum)

Convex deploy edildikten sonra seed verilerini oluşturun:

```bash
npx convex run seed:ensureDefaults
```

Bu komut varsayılan plan, kategori ve diğer gerekli verileri oluşturur.

---

## ▶️ Projeyi Çalıştırma

Projeyi çalıştırmak için **3 ayrı terminal** kullanmanız gerekir:

### Hızlı Başlangıç

```bash
# Terminal 1 — Convex Backend (gerçek zamanlı veritabanı)
npm run convex:dev

# Terminal 2 — Web Uygulaması (Next.js dashboard)
npm run web:dev

# Terminal 3 — Worker (opsiyonel, AI makale üretimi için)
npm run worker
```

> 🌐 Uygulama **http://localhost:3002** adresinde çalışır.

### Adım Adım Detaylı Başlatma

#### Terminal 1: Convex Backend

```bash
npm run convex:dev
```

- "Convex functions ready!" mesajını görene kadar bekleyin
- Bu terminal açık kalmalıdır (real-time sync sağlar)
- Schema değişiklikleri otomatik deploy edilir

#### Terminal 2: Next.js Web Uygulaması

```bash
npm run web:dev
```

- http://localhost:3002 adresinde yayınlanır
- Dashboard: http://localhost:3002/dashboard
- Blog: http://localhost:3002/blog
- Fiyatlandırma: http://localhost:3002/pricing

#### Terminal 3: Queue Worker (Opsiyonel)

```bash
npm run worker
```

- ⚠️ **Convex hazır olduktan sonra** başlatın ("Convex functions ready!" mesajını bekleyin)
- Dashboard'dan oluşturulan işleri arka planda işler
- AI agent pipeline'ını çalıştırır (Research → SEO → Write → Review → Publish)
- `WORKER_CONCURRENCY` env ile eş zamanlı iş sayısını ayarlayabilirsiniz

### Başlatma Sırası

```
1. Convex Backend  →  "Convex functions ready!" bekleyin
2. Web Uygulaması  →  http://localhost:3002 açılır
3. Worker          →  Kuyruk işlemeye başlar
```

> 💡 **Not:** Worker olmadan da web uygulamasını kullanabilirsiniz. Worker yalnızca kuyruktan makale üretimi için gereklidir.

### CLI ile Makale Üretimi (Dashboard Olmadan)

Terminalden doğrudan makale üretmek isterseniz:

```bash
# Tek keyword ile makale üretimi
npm run run-workflow

# URL'den otomatik keyword çıkarma + makale
npm run run-from-url

# İçerik kümeleme (1 URL → 10+ makale)
npm run run-cluster
```

### Sorun Giderme

| Sorun | Çözüm |
|-------|--------|
| `Convex functions ready!` gelmezse | `web/.env.local` dosyasında `CONVEX_DEPLOYMENT` doğru mu kontrol edin |
| Worker bağlantı hatası | Kök `.env`'deki `CONVEX_URL` değerini kontrol edin |
| `OPENAI_API_KEY` hatası | API anahtarınızın geçerli ve bakiyenizin yeterli olduğundan emin olun |
| Port 3002 meşgul | Başka bir işlem portu kullanıyorsa `npx kill-port 3002` ile kapatın |
| Stripe webhook hatası | `STRIPE_WEBHOOK_SECRET` doğru mu, Stripe Dashboard'dan kontrol edin |

---

## 📖 Kullanım

### Web Dashboard

1. **Dashboard** (`/dashboard`) → İş oluşturma, durum izleme
2. **Kuyruk** (`/dashboard/queue`) → Toplu iş yönetimi
3. **Outputs** (`/dashboard/outputs`) → Üretilen makaleleri görüntüleme
4. **API Keys** (`/dashboard/api-keys`) → API anahtar yönetimi
5. **Billing** (`/dashboard/billing`) → Plan ve fatura yönetimi
6. **Blog** (`/blog`) → Yayınlanan makaleleri görüntüleme

### Input Format

`inputs/sample-keywords.json`:

```json
[
  {
    "keyword": "best laptop for students",
    "notes": "Focus on budget options under $500"
  }
]

---

## 📁 Proje Yapısı

```
affiliate-agent-factory/
├── agents/                 # AI agent prompt şablonları (.md)
│   ├── researcher.md       # Kaynak araştırma promptu
│   ├── seo-strategist.md   # SEO strateji promptu
│   ├── product-grounder.md # Ürün doğrulama promptu
│   ├── writer.md           # Makale yazma promptu
│   ├── reviewer.md         # Kalite kontrol promptu
│   ├── publisher.md        # Yayın hazırlık promptu
│   ├── content-cluster.md  # İçerik kümeleme promptu
│   └── keyword-expander.md # Keyword genişletme promptu
│
├── config/                 # Uygulama konfigürasyonu
│   └── config.ts           # OpenAI, WordPress, path ayarları
│
├── schemas/                # JSON Schema doğrulama
│
├── src/
│   ├── runner/             # Workflow orkestrasyon motoru
│   ├── agents/             # Agent executor + placeholder çözümleyici
│   ├── llm/                # LLM provider soyutlaması
│   ├── publishing/         # WordPress & API publisher
│   ├── storage/            # Output yazıcı
│   ├── validators/         # Zod, JSON Schema, publish guard
│   └── worker/             # Kuyruk worker
│
├── workflows/              # JSON workflow tanımları
│   ├── affiliate-article-workflow.json
│   └── affiliate-cluster-workflow.json
│
├── web/                    # Next.js SaaS web uygulaması
│   ├── app/
│   │   ├── page.tsx        # Landing page
│   │   ├── pricing/        # Fiyatlandırma sayfası
│   │   ├── blog/           # Blog (yayınlanan makaleler)
│   │   ├── dashboard/      # Yönetim paneli
│   │   │   ├── queue/      # Kuyruk yönetimi
│   │   │   ├── outputs/    # Üretilen içerikler
│   │   │   ├── api-keys/   # API anahtar yönetimi
│   │   │   ├── billing/    # Faturalandırma
│   │   │   ├── settings/   # Ayarlar
│   │   │   └── onboarding/ # Kullanıcı onboarding
│   │   └── api/            # API routes (auth, WordPress push)
│   ├── convex/             # Convex schema + functions
│   ├── components/         # UI bileşenleri
│   └── lib/                # Yardımcı modüller (auth, utils)
│
├── inputs/                 # Örnek keyword dosyaları
├── outputs/                # Üretilen JSON çıktılar
└── wordpress-plugin/       # WordPress eklentisi
```

---

## 🔌 API Referansı

### Public API

```bash
# Makale listesi
GET /api/public/articles?apiKey=YOUR_KEY

# Tek makale
GET /api/public/articles/:slug?apiKey=YOUR_KEY
```

### WordPress Push

```bash
POST /api/wordpress/push
Content-Type: application/json

{
  "articleId": "article_id",
  "targetId": "publish_target_id"
}
```

---

## 💰 Planlar & Fiyatlandırma

| Plan | Fiyat | Makale/Ay | Site | API | Özellikler |
|------|-------|-----------|------|-----|------------|
| **Free** | $0 | 5 | 1 | ❌ | Temel AI modeli |
| **Starter** | $29/ay | 50 | 2 | ❌ | Gelişmiş modeller |
| **Pro** | $79/ay | 200 | 5 | ✅ | Gelişmiş SEO, API erişimi |
| **Business** | $199/ay | 500 | 10 | ✅ | Toplu işleme, webhook |
| **Enterprise** | Özel | Sınırsız | Sınırsız | ✅ | Özel entegrasyonlar |

---

## 🤝 Katkıda Bulunma

1. Fork edin
2. Feature branch oluşturun (`git checkout -b feature/amazing-feature`)
3. Değişikliklerinizi commit edin (`git commit -m 'feat: add amazing feature'`)
4. Branch'inizi push edin (`git push origin feature/amazing-feature`)
5. Pull Request açın

---

## 📄 Lisans

Bu proje [MIT](LICENSE) lisansı ile lisanslanmıştır.

---
