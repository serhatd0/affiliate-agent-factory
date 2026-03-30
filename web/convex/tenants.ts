import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { DEFAULT_TENANT_ID } from "./schema";

export const ensureDefault = mutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", DEFAULT_TENANT_ID))
      .first();
    if (existing) return existing._id;
    const now = Date.now();
    return await ctx.db.insert("tenants", {
      slug: DEFAULT_TENANT_ID,
      name: "Default",
      plan: "free",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    return await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .first();
  },
});

export const getById = query({
  args: { id: v.id("tenants") },
  handler: async (ctx, { id }) => {
    return await ctx.db.get(id);
  },
});

export const getPlan = query({
  args: { tenantId: v.union(v.id("tenants"), v.string()) },
  handler: async (ctx, { tenantId }) => {
    let tenant;
    if (typeof tenantId === "string") {
      tenant = await ctx.db
        .query("tenants")
        .withIndex("by_slug", (q) => q.eq("slug", tenantId))
        .first();
    } else {
      tenant = await ctx.db.get(tenantId);
    }
    return tenant?.plan ?? "free";
  },
});

export const updatePlan = mutation({
  args: {
    tenantId: v.id("tenants"),
    plan: v.string(),
  },
  handler: async (ctx, { tenantId, plan }) => {
    const now = Date.now();
    await ctx.db.patch(tenantId, { plan, updatedAt: now });
    return tenantId;
  },
});

export const listByUser = query({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    const memberships = await ctx.db
      .query("tenant_memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const tenants = await Promise.all(
      memberships.map((m) => ctx.db.get(m.tenantId))
    );
    return tenants.filter(Boolean);
  },
});
