# Convex Kurulumu

Bu proje veri katmanı olarak Convex kullanır. Başlamak için:

## 1. Convex Hesabı ve Proje

1. [convex.dev](https://convex.dev) adresinden ücretsiz hesap oluşturun
2. Proje kökünden `npm run convex:dev` çalıştırın (veya `cd web` sonra `npx convex dev`)
3. Convex fonksiyonları deploy edilene kadar bekleyin
4. İlk çalıştırmada proje oluşturma veya mevcut projeye bağlanma adımlarını takip edin

## 2. Ortam Değişkenleri

### Dosya Konumları

| Dosya | Kullanım |
|-------|----------|
| `web/.env.local` | Next.js (web uygulaması) — Convex, Stripe, Auth |
| `.env` veya `.env.local` (kök) | Worker, run-workflow, run-cluster — Convex, OpenAI, WordPress |

`npx convex dev` çalıştığında `web/.env.local` dosyasına otomatik eklenir:
- `CONVEX_DEPLOYMENT`
- `NEXT_PUBLIC_CONVEX_URL`

### web/.env.local (Next.js)

```env
# Convex (npx convex dev ile otomatik eklenir)
CONVEX_DEPLOYMENT=dev:your-project-id
NEXT_PUBLIC_CONVEX_URL=https://your-project.eu-west-1.convex.cloud

# Auth (jose JWT)
AUTH_SECRET=your-secret-min-32-chars

# Stripe (Faz 3 - Monetization)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=http://localhost:3002

# Public API (opsiyonel)
# API_PUBLIC_KEY=...
# API_CORS_ORIGIN=https://siteniz.com
# API_SITE_NAME=Site Adı
# NEXT_PUBLIC_BASE_URL=http://localhost:3002
```

### .env (proje kökü — Worker için)

```env
# Convex (Worker Convex'e bağlanır)
CONVEX_URL=https://your-project.eu-west-1.convex.cloud
# veya NEXT_PUBLIC_CONVEX_URL (aynı değer)

# OpenAI
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
# OPENAI_BASE_URL=https://openrouter.ai/api/v1  # OpenRouter için

# WordPress (aktarım butonu)
# WP_SITE_URL=https://siteniz.com
# WP_USERNAME=admin
# WP_APP_PASSWORD=xxxx xxxx xxxx xxxx
# WP_INSECURE_SSL=1

# Worker
WORKER_CONCURRENCY=1
```

**Önemli:** `CONVEX_URL` (kök) ile `NEXT_PUBLIC_CONVEX_URL` (web) aynı Convex deployment URL'sine işaret etmeli.

### Stripe Webhook

Stripe Dashboard → Webhooks → `POST /api/webhooks/stripe`  
Event'ler: `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`

## 3. Varsayılan Verileri Oluşturma

İlk deploy sonrası Convex Dashboard'dan `convex/seed.ts` içindeki `ensureDefaults` mutation'ını çalıştırın.
Veya: `npx convex run seed:ensureDefaults`

## 4. Worker Çalıştırma

Worker Convex kullanacak şekilde yapılandırıldı. `CONVEX_URL` veya `NEXT_PUBLIC_CONVEX_URL` set edildiğinde otomatik olarak Convex backend'e bağlanır.

```bash
# Proje kökünden
npm run worker
```

## 5. Geliştirme

```bash
# Terminal 1: Convex + Next.js (proje kökünden)
npm run convex:dev

# Terminal 2: Worker (opsiyonel, Convex hazır olduktan SONRA)
npm run worker
```

**Önemli:** Worker'ı "Convex functions ready!" mesajından sonra başlatın.

## 6. Kontrol Listesi

- [ ] `web/.env.local` — `NEXT_PUBLIC_CONVEX_URL` kök `.env`'deki `CONVEX_URL` ile aynı mı?
- [ ] Kök `.env` — `CONVEX_URL` veya `NEXT_PUBLIC_CONVEX_URL` Worker için tanımlı mı?
- [ ] `web/.env.local` — Stripe kullanıyorsanız `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_APP_URL` tanımlı mı?
- [ ] `web/.env.local` — `AUTH_SECRET` (min 32 karakter) production için güçlü bir değer mi?

## 7. .env Senkronizasyonu

| Dosya | Convex URL |
|-------|------------|
| `.env` (kök) | `CONVEX_URL` — Worker için |
| `.env.local` (kök) | `CONVEX_URL` — Worker override |
| `web/.env` | `NEXT_PUBLIC_CONVEX_URL` — Next.js |
| `web/.env.local` | `NEXT_PUBLIC_CONVEX_URL` — Next.js override |

**Tüm Convex URL'leri aynı deployment'a işaret etmeli.** Örn: `https://coordinated-perch-863.eu-west-1.convex.cloud`
