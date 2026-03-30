import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const createPending = mutation({
  args: {
    inputJobId: v.string(),
    keywords: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const ids: string[] = [];
    for (let i = 0; i < args.keywords.length; i++) {
      const id = await ctx.db.insert("article_jobs", {
        inputJobId: args.inputJobId,
        keyword: args.keywords[i],
        articleIndex: i,
        status: "pending",
        createdAt: now,
      });
      ids.push(id);
    }
    return ids;
  },
});

export const complete = mutation({
  args: {
    id: v.id("article_jobs"),
    outputPath: v.string(),
  },
  handler: async (ctx, { id, outputPath }) => {
    const now = Date.now();
    await ctx.db.patch(id, {
      status: "completed",
      outputPath,
      completedAt: now,
    });
    return true;
  },
});

export const addWithOutputs = mutation({
  args: {
    inputJobId: v.string(),
    keywords: v.array(v.string()),
    outputPaths: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("article_jobs")
      .withIndex("by_input_job", (q) => q.eq("inputJobId", args.inputJobId))
      .collect();
    const now = Date.now();
    if (existing.length > 0) {
      for (let i = 0; i < Math.min(existing.length, args.outputPaths.length); i++) {
        await ctx.db.patch(existing[i]._id, {
          status: "completed",
          outputPath: args.outputPaths[i],
          completedAt: now,
        });
      }
      return existing.map((e) => e._id);
    }
    const ids: string[] = [];
    for (let i = 0; i < args.keywords.length; i++) {
      const path = args.outputPaths[i] ?? null;
      const id = await ctx.db.insert("article_jobs", {
        inputJobId: args.inputJobId,
        keyword: args.keywords[i],
        articleIndex: i,
        status: path ? "completed" : "pending",
        outputPath: path ? path : undefined,
        createdAt: now,
        completedAt: path ? now : undefined,
      });
      ids.push(id);
    }
    return ids;
  },
});

export const listByInputJob = query({
  args: { inputJobId: v.string() },
  handler: async (ctx, { inputJobId }) => {
    return await ctx.db
      .query("article_jobs")
      .withIndex("by_input_job", (q) => q.eq("inputJobId", inputJobId))
      .collect();
  },
});
