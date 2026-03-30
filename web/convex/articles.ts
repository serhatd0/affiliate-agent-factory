import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const insert = mutation({
  args: {
    articleJobId: v.string(),
    tenantId: v.string(),
    siteId: v.string(),
    title: v.string(),
    slug: v.string(),
    html: v.string(),
    meta: v.optional(v.string()),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("articles", {
      articleJobId: args.articleJobId,
      tenantId: args.tenantId,
      siteId: args.siteId,
      title: args.title,
      slug: args.slug,
      html: args.html,
      meta: args.meta,
      status: args.status ?? "draft",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const getBySlug = query({
  args: { slug: v.string(), tenantId: v.optional(v.string()) },
  handler: async (ctx, { slug, tenantId }) => {
    let q = ctx.db.query("articles").withIndex("by_slug", (i) => i.eq("slug", slug));
    const all = await q.collect();
    if (tenantId) {
      return all.find((a) => a.tenantId === tenantId) ?? all[0] ?? null;
    }
    return all[0] ?? null;
  },
});

export const list = query({
  args: {
    tenantId: v.optional(v.string()),
    siteId: v.optional(v.string()),
    status: v.optional(v.string()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let all;
    if (args.tenantId) {
      all = await ctx.db
        .query("articles")
        .withIndex("by_tenant", (i) => i.eq("tenantId", args.tenantId!))
        .order("desc")
        .collect();
    } else {
      all = await ctx.db.query("articles").order("desc").collect();
    }
    let filtered = all;
    if (args.siteId) filtered = filtered.filter((a) => a.siteId === args.siteId);
    if (args.status) filtered = filtered.filter((a) => a.status === args.status);
    const offset = args.offset ?? 0;
    const limit = args.limit ?? 50;
    return filtered.slice(offset, offset + limit);
  },
});

export const update = mutation({
  args: {
    slug: v.string(),
    tenantId: v.optional(v.string()),
    title: v.optional(v.string()),
    html: v.optional(v.string()),
    meta: v.optional(v.string()),
    status: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const articles = await ctx.db
      .query("articles")
      .withIndex("by_slug", (i) => i.eq("slug", args.slug))
      .collect();
    const article = args.tenantId
      ? articles.find((a) => a.tenantId === args.tenantId)
      : articles[0];
    if (!article) return false;
    const updates: Record<string, unknown> = { updatedAt: Date.now() };
    if (args.title !== undefined) updates.title = args.title;
    if (args.html !== undefined) updates.html = args.html;
    if (args.meta !== undefined) updates.meta = args.meta;
    if (args.status !== undefined) {
      updates.status = args.status;
      if (args.status === "published") updates.publishedAt = Date.now();
    }
    await ctx.db.patch(article._id, updates);
    return true;
  },
});

export const setExternalId = mutation({
  args: {
    slug: v.string(),
    tenantId: v.optional(v.string()),
    externalId: v.string(),
  },
  handler: async (ctx, args) => {
    const articles = await ctx.db
      .query("articles")
      .withIndex("by_slug", (i) => i.eq("slug", args.slug))
      .collect();
    const article = args.tenantId
      ? articles.find((a) => a.tenantId === args.tenantId)
      : articles[0];
    if (!article) return false;
    await ctx.db.patch(article._id, {
      externalId: args.externalId,
      updatedAt: Date.now(),
    });
    return true;
  },
});
