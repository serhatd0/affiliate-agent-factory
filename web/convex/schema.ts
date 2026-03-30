/**
 * Convex schema - SaaS data model.
 * Replaces SQLite schema from src/db/schema.ts
 */

import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const DEFAULT_TENANT_ID = "default";
export const DEFAULT_SITE_ID = "default";

export default defineSchema({
  tenants: defineTable({
    slug: v.optional(v.string()),
    name: v.string(),
    plan: v.string(),
    status: v.string(),
    apiKeyHash: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_api_key_hash", ["apiKeyHash"])
    .index("by_slug", ["slug"]),

  users: defineTable({
    tenantId: v.optional(v.string()),
    email: v.optional(v.string()),
    passwordHash: v.optional(v.string()),
    role: v.string(),
    createdAt: v.number(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_email", ["email"]),

  tenant_memberships: defineTable({
    userId: v.string(),
    tenantId: v.id("tenants"),
    role: v.string(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_tenant", ["tenantId"]),

  api_keys: defineTable({
    tenantId: v.id("tenants"),
    name: v.string(),
    keyHash: v.string(),
    createdAt: v.number(),
    expiresAt: v.optional(v.number()),
    lastUsedAt: v.optional(v.number()),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_key_hash", ["keyHash"]),

  sites: defineTable({
    slug: v.optional(v.string()),
    tenantId: v.id("tenants"),
    domain: v.string(),
    locale: v.string(),
    cmsType: v.string(),
    permalinkMode: v.string(),
    createdAt: v.number(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_slug", ["slug"]),

  publish_targets: defineTable({
    siteId: v.id("sites"),
    type: v.string(),
    endpoint: v.string(),
    config: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_site", ["siteId"]),

  jobs: defineTable({
    sourceUrl: v.optional(v.string()),
    mode: v.optional(v.string()),
    keyword: v.optional(v.string()),
    affiliateLinks: v.optional(v.string()),
    status: v.string(),
    tenantId: v.optional(v.string()),
    siteId: v.optional(v.string()),
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    articleCount: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    resultPaths: v.optional(v.string()),
    summarySlug: v.optional(v.string()),
    retryCount: v.optional(v.number()),
    maxRetries: v.optional(v.number()),
    dlqAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_status", ["status"])
    .index("by_tenant", ["tenantId"])
    .index("by_created_at", ["createdAt"])
    .index("by_status_created", ["status", "createdAt"]),

  article_jobs: defineTable({
    inputJobId: v.string(),
    keyword: v.string(),
    articleIndex: v.number(),
    status: v.string(),
    outputPath: v.optional(v.string()),
    createdAt: v.number(),
    completedAt: v.optional(v.number()),
  })
    .index("by_input_job", ["inputJobId"])
    .index("by_status", ["status"]),

  articles: defineTable({
    articleJobId: v.string(),
    tenantId: v.string(),
    siteId: v.string(),
    title: v.string(),
    slug: v.string(),
    html: v.string(),
    meta: v.optional(v.string()),
    status: v.string(),
    publishedAt: v.optional(v.number()),
    externalId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_site", ["siteId"])
    .index("by_slug", ["slug"])
    .index("by_tenant_slug", ["tenantId", "slug"]),

  billing_events: defineTable({
    tenantId: v.string(),
    eventType: v.string(),
    quantity: v.number(),
    createdAt: v.number(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_event_created", ["tenantId", "eventType", "createdAt"]),

  audit_log: defineTable({
    tenantId: v.optional(v.string()),
    actor: v.optional(v.string()),
    action: v.string(),
    resource: v.optional(v.string()),
    details: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_created", ["createdAt"]),

  subscriptions: defineTable({
    tenantId: v.id("tenants"),
    stripeCustomerId: v.optional(v.string()),
    stripeSubscriptionId: v.optional(v.string()),
    plan: v.string(),
    status: v.string(),
    currentPeriodEnd: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_stripe_customer", ["stripeCustomerId"]),

  invoices: defineTable({
    tenantId: v.id("tenants"),
    stripeInvoiceId: v.optional(v.string()),
    amount: v.number(),
    status: v.string(),
    createdAt: v.number(),
  })
    .index("by_tenant", ["tenantId"]),

  webhook_templates: defineTable({
    name: v.string(),
    payload: v.string(),
    createdAt: v.number(),
  }),
});
