import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const insertEvent = mutation({
  args: {
    tenantId: v.string(),
    eventType: v.union(v.literal("article_generated"), v.literal("api_call")),
    quantity: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("billing_events", {
      tenantId: args.tenantId,
      eventType: args.eventType,
      quantity: args.quantity ?? 1,
      createdAt: now,
    });
  },
});

export const getSummary = query({
  args: { tenantId: v.optional(v.string()) },
  handler: async (ctx, { tenantId }) => {
    let all = await ctx.db.query("billing_events").collect();
    if (tenantId) all = all.filter((e) => e.tenantId === tenantId);
    const articles = all
      .filter((e) => e.eventType === "article_generated")
      .reduce((s, e) => s + e.quantity, 0);
    const apiCalls = all
      .filter((e) => e.eventType === "api_call")
      .reduce((s, e) => s + e.quantity, 0);
    return { articles, api_calls: apiCalls };
  },
});

export const listEvents = query({
  args: {
    tenantId: v.optional(v.string()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let all = await ctx.db.query("billing_events").order("desc").collect();
    if (args.tenantId) all = all.filter((e) => e.tenantId === args.tenantId);
    const offset = args.offset ?? 0;
    const limit = args.limit ?? 50;
    return all.slice(offset, offset + limit);
  },
});

export const getArticlesUsedThisMonth = query({
  args: { tenantId: v.string() },
  handler: async (ctx, { tenantId }) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const start = new Date(year, month, 1).getTime();
    const end = new Date(year, month + 1, 1).getTime();
    const events = await ctx.db
      .query("billing_events")
      .withIndex("by_tenant_event_created", (q) =>
        q.eq("tenantId", tenantId).eq("eventType", "article_generated")
      )
      .collect();
    return events
      .filter((e) => e.createdAt >= start && e.createdAt < end)
      .reduce((s, e) => s + e.quantity, 0);
  },
});
