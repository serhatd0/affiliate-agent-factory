/**
 * SaaS plan definitions, limits, and pricing metadata.
 */

export type PlanId = "free" | "starter" | "pro" | "business" | "enterprise";

export interface PlanLimits {
  articles_per_month: number;
  sites_per_tenant: number;
  api_enabled: boolean;
}

export interface PlanMeta {
  name: string;
  price: number; // monthly USD, 0 = free, -1 = custom
  description: string;
  features: string[];
  popular?: boolean;
}

export const PLANS: Record<PlanId, PlanLimits> = {
  free: {
    articles_per_month: 5,
    sites_per_tenant: 1,
    api_enabled: false,
  },
  starter: {
    articles_per_month: 50,
    sites_per_tenant: 2,
    api_enabled: true,
  },
  pro: {
    articles_per_month: 200,
    sites_per_tenant: 5,
    api_enabled: true,
  },
  business: {
    articles_per_month: 500,
    sites_per_tenant: 10,
    api_enabled: true,
  },
  enterprise: {
    articles_per_month: -1, // unlimited
    sites_per_tenant: 50,
    api_enabled: true,
  },
};

export const PLAN_META: Record<PlanId, PlanMeta> = {
  free: {
    name: "Free",
    price: 0,
    description: "Sistemi keşfedin",
    features: [
      "Ayda 5 makale",
      "1 site",
      "Temel AI modeli",
      "Blog önizleme",
    ],
  },
  starter: {
    name: "Starter",
    price: 29,
    description: "Küçük projeler için",
    features: [
      "Ayda 50 makale",
      "2 site",
      "API erişimi",
      "WordPress entegrasyonu",
      "E-posta destek",
    ],
  },
  pro: {
    name: "Pro",
    price: 79,
    description: "Büyüyen ekipler için",
    popular: true,
    features: [
      "Ayda 200 makale",
      "5 site",
      "API erişimi",
      "WordPress entegrasyonu",
      "Öncelikli destek",
      "Gelişmiş SEO analizi",
    ],
  },
  business: {
    name: "Business",
    price: 199,
    description: "Ölçeklenebilir operasyonlar",
    features: [
      "Ayda 500 makale",
      "10 site",
      "API erişimi",
      "Toplu işleme",
      "Özel webhook'lar",
      "Özel hesap yöneticisi",
    ],
  },
  enterprise: {
    name: "Enterprise",
    price: -1,
    description: "Kurumsal ihtiyaçlar",
    features: [
      "Sınırsız makale",
      "50 site",
      "Özel API limitleri",
      "SLA garantisi",
      "Özel entegrasyonlar",
      "7/24 destek",
    ],
  },
};

export const PLAN_ORDER: PlanId[] = ["free", "starter", "pro", "business", "enterprise"];

export function getPlanLimits(planId: string): PlanLimits {
  const plan = planId?.toLowerCase() as PlanId;
  return PLANS[plan] ?? PLANS.free;
}

export function isUnlimited(planId: string): boolean {
  const limits = getPlanLimits(planId);
  return limits.articles_per_month < 0;
}

export function getPlanMeta(planId: string): PlanMeta {
  const plan = planId?.toLowerCase() as PlanId;
  return PLAN_META[plan] ?? PLAN_META.free;
}

export function canUpgrade(currentPlan: string, targetPlan: string): boolean {
  const currentIdx = PLAN_ORDER.indexOf(currentPlan.toLowerCase() as PlanId);
  const targetIdx = PLAN_ORDER.indexOf(targetPlan.toLowerCase() as PlanId);
  return targetIdx > currentIdx;
}
