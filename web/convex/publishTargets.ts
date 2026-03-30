import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const create = mutation({
  args: {
    siteId: v.id("sites"),
    type: v.union(
      v.literal("wordpress"),
      v.literal("webhook"),
      v.literal("custom_api")
    ),
    endpoint: v.string(),
    config: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("publish_targets", {
      siteId: args.siteId,
      type: args.type,
      endpoint: args.endpoint,
      config: args.config,
      createdAt: now,
    });
  },
});

export const getById = query({
  args: { id: v.id("publish_targets") },
  handler: async (ctx, { id }) => ctx.db.get(id),
});

export const listBySite = query({
  args: { siteId: v.id("sites") },
  handler: async (ctx, { siteId }) => {
    return await ctx.db
      .query("publish_targets")
      .withIndex("by_site", (q) => q.eq("siteId", siteId))
      .collect();
  },
});

export const getDefaultForSite = query({
  args: { siteId: v.id("sites") },
  handler: async (ctx, { siteId }) => {
    const targets = await ctx.db
      .query("publish_targets")
      .withIndex("by_site", (q) => q.eq("siteId", siteId))
      .collect();
    return targets[0] ?? null;
  },
});
