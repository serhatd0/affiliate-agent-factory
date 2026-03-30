import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { DEFAULT_TENANT_ID } from "./schema";

export const create = mutation({
  args: {
    domain: v.string(),
    locale: v.optional(v.string()),
    cmsType: v.optional(v.string()),
    permalinkMode: v.optional(v.string()),
    tenantId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const tenant = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) =>
        q.eq("slug", args.tenantId ?? DEFAULT_TENANT_ID)
      )
      .first();
    if (!tenant) throw new Error("Tenant not found");
    const now = Date.now();
    return await ctx.db.insert("sites", {
      tenantId: tenant._id,
      domain: args.domain,
      locale: args.locale ?? "tr-TR",
      cmsType: args.cmsType ?? "wordpress",
      permalinkMode: args.permalinkMode ?? "post-name",
      createdAt: now,
    });
  },
});

export const getById = query({
  args: { id: v.id("sites") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    return await ctx.db
      .query("sites")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
  },
});

export const listByTenant = query({
  args: { tenantId: v.union(v.id("tenants"), v.string()) },
  handler: async (ctx, { tenantId }) => {
    if (typeof tenantId === "string") {
      const tenant = await ctx.db
        .query("tenants")
        .withIndex("by_slug", (q) => q.eq("slug", tenantId))
        .first();
      if (!tenant) return [];
      return ctx.db
        .query("sites")
        .withIndex("by_tenant", (q) => q.eq("tenantId", tenant._id))
        .collect();
    }
    return ctx.db
      .query("sites")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();
  },
});
