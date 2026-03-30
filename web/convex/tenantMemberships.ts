import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const add = mutation({
  args: {
    userId: v.string(),
    tenantId: v.id("tenants"),
    role: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("tenant_memberships")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("tenantId"), args.tenantId))
      .first();
    if (existing) return existing._id;
    const now = Date.now();
    return await ctx.db.insert("tenant_memberships", {
      userId: args.userId,
      tenantId: args.tenantId,
      role: args.role,
      createdAt: now,
    });
  },
});

export const remove = mutation({
  args: {
    userId: v.string(),
    tenantId: v.id("tenants"),
  },
  handler: async (ctx, args) => {
    const m = await ctx.db
      .query("tenant_memberships")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .filter((q) => q.eq(q.field("tenantId"), args.tenantId))
      .first();
    if (m) await ctx.db.delete(m._id);
    return true;
  },
});

export const listByTenant = query({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, { tenantId }) => {
    return await ctx.db
      .query("tenant_memberships")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();
  },
});

export const listByUser = query({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    return await ctx.db
      .query("tenant_memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const getRole = query({
  args: { userId: v.string(), tenantId: v.id("tenants") },
  handler: async (ctx, { userId, tenantId }) => {
    const m = await ctx.db
      .query("tenant_memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .filter((q) => q.eq(q.field("tenantId"), tenantId))
      .first();
    return m?.role ?? null;
  },
});
