import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const create = mutation({
  args: {
    tenantId: v.id("tenants"),
    name: v.string(),
    keyHash: v.string(),
    expiresAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("api_keys", {
      tenantId: args.tenantId,
      name: args.name,
      keyHash: args.keyHash,
      createdAt: now,
      expiresAt: args.expiresAt,
    });
  },
});

export const listByTenant = query({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, { tenantId }) => {
    return await ctx.db
      .query("api_keys")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .collect();
  },
});

export const deleteKey = mutation({
  args: { id: v.id("api_keys") },
  handler: async (ctx, { id }) => {
    await ctx.db.delete(id);
    return true;
  },
});

export const getTenantByKeyHash = query({
  args: { keyHash: v.string() },
  handler: async (ctx, { keyHash }) => {
    const key = await ctx.db
      .query("api_keys")
      .withIndex("by_key_hash", (q) => q.eq("keyHash", keyHash))
      .first();
    if (!key) return null;
    if (key.expiresAt != null && key.expiresAt < Date.now()) return null;
    const tenant = await ctx.db.get(key.tenantId);
    return tenant;
  },
});

export const updateLastUsed = mutation({
  args: { id: v.id("api_keys") },
  handler: async (ctx, { id }) => {
    await ctx.db.patch(id, { lastUsedAt: Date.now() });
    return true;
  },
});
