import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("webhook_templates").collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    payload: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("webhook_templates", {
      name: args.name,
      payload: args.payload,
      createdAt: now,
    });
  },
});

export const getArticlePublishExample = query({
  args: {},
  handler: async (ctx) => {
    const t = await ctx.db
      .query("webhook_templates")
      .filter((q) => q.eq(q.field("name"), "article_publish"))
      .first();
    if (t) return t.payload;
    return JSON.stringify(
      {
        event: "article.published",
        slug: "example-slug",
        title: "Article Title",
        timestamp: new Date().toISOString(),
      },
      null,
      2
    );
  },
});
