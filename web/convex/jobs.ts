import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { DEFAULT_TENANT_ID, DEFAULT_SITE_ID } from "./schema";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export const add = mutation({
  args: {
    sourceUrl: v.optional(v.string()),
    mode: v.optional(v.string()),
    keyword: v.optional(v.string()),
    affiliateLinks: v.optional(v.string()),
    tenantId: v.optional(v.string()),
    siteId: v.optional(v.string()),
  },
  handler: async (ctx, { sourceUrl, mode, keyword, affiliateLinks, tenantId, siteId }) => {
    const tid = tenantId ?? DEFAULT_TENANT_ID;
    const sid = siteId ?? DEFAULT_SITE_ID;
    const now = Date.now();
    const cutoff = now - TWENTY_FOUR_HOURS_MS;
    const jobMode = mode ?? "cluster";

    if (jobMode === "cluster" && sourceUrl) {
      const duplicate = await ctx.db
        .query("jobs")
        .withIndex("by_tenant", (q) => q.eq("tenantId", tid))
        .filter((q) =>
          q.and(
            q.eq(q.field("sourceUrl"), sourceUrl.trim()),
            q.gte(q.field("createdAt"), cutoff),
            q.neq(q.field("status"), "dead")
          )
        )
        .first();

      if (duplicate) return { id: duplicate._id, duplicate: true };

      const processingSame = await ctx.db
        .query("jobs")
        .withIndex("by_status", (q) => q.eq("status", "processing"))
        .filter((q) => q.eq(q.field("sourceUrl"), sourceUrl.trim()))
        .first();

      if (processingSame) return { id: processingSame._id, duplicate: true };
    }

    const id = await ctx.db.insert("jobs", {
      sourceUrl: sourceUrl?.trim(),
      mode: jobMode,
      keyword: keyword?.trim(),
      affiliateLinks: affiliateLinks,
      status: "pending",
      tenantId: tid,
      siteId: sid,
      retryCount: 0,
      maxRetries: 3,
      createdAt: now,
    });
    return { id, duplicate: false };
  },
});

export const getNextPending = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("jobs")
      .withIndex("by_status_created", (q) => q.eq("status", "pending"))
      .order("asc")
      .first();
  },
});

export const claim = mutation({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => {
    const job = await ctx.db.get(id);
    if (!job || job.status !== "pending") return false;
    await ctx.db.patch(id, {
      status: "processing",
      startedAt: Date.now(),
    });
    return true;
  },
});

export const complete = mutation({
  args: {
    id: v.id("jobs"),
    articleCount: v.number(),
    resultPaths: v.array(v.string()),
    summarySlug: v.string(),
  },
  handler: async (ctx, { id, articleCount, resultPaths, summarySlug }) => {
    const job = await ctx.db.get(id);
    if (!job) return false;
    await ctx.db.patch(id, {
      status: "completed",
      completedAt: Date.now(),
      articleCount,
      resultPaths: JSON.stringify(resultPaths),
      summarySlug,
      errorMessage: undefined,
    });
    return true;
  },
});

export const fail = mutation({
  args: {
    id: v.id("jobs"),
    errorMessage: v.string(),
  },
  handler: async (ctx, { id, errorMessage }) => {
    const job = await ctx.db.get(id);
    if (!job) return false;
    const retryCount = (job.retryCount ?? 0) + 1;
    const maxRetries = job.maxRetries ?? 3;

    if (retryCount >= maxRetries) {
      await ctx.db.patch(id, {
        status: "dead",
        completedAt: Date.now(),
        errorMessage,
        retryCount,
        dlqAt: Date.now(),
      });
    } else {
      await ctx.db.patch(id, {
        status: "pending",
        completedAt: Date.now(),
        errorMessage,
        retryCount,
        startedAt: undefined,
      });
    }
    return true;
  },
});

export const getById = query({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => {
    return await ctx.db.get(id);
  },
});

export const list = query({
  args: {
    status: v.optional(v.string()),
    tenantId: v.optional(v.string()),
    siteId: v.optional(v.string()),
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let all;
    if (args.tenantId) {
      all = await ctx.db
        .query("jobs")
        .withIndex("by_tenant", (i) => i.eq("tenantId", args.tenantId!))
        .order("desc")
        .collect();
    } else if (args.status) {
      const status = args.status;
      all = await ctx.db
        .query("jobs")
        .withIndex("by_status", (i) => i.eq("status", status))
        .order("desc")
        .collect();
    } else {
      all = await ctx.db.query("jobs").order("desc").collect();
    }
    let filtered = all;
    if (args.status && args.tenantId) {
      filtered = filtered.filter((j) => j.status === args.status);
    }
    if (args.siteId) {
      filtered = filtered.filter((j) => j.siteId === args.siteId || !j.siteId);
    }
    const offset = args.offset ?? 0;
    const limit = args.limit ?? 50;
    return filtered.slice(offset, offset + limit);
  },
});

export const resetStale = mutation({
  args: {},
  handler: async (ctx) => {
    const stale = await ctx.db
      .query("jobs")
      .withIndex("by_status", (q) => q.eq("status", "processing"))
      .collect();
    let count = 0;
    for (const job of stale) {
      await ctx.db.patch(job._id, {
        status: "pending",
        startedAt: undefined,
      });
      count++;
    }
    return count;
  },
});

export const deleteJob = mutation({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => {
    const idStr = id as unknown as string;
    const articleJobs = await ctx.db
      .query("article_jobs")
      .withIndex("by_input_job", (q) => q.eq("inputJobId", idStr))
      .collect();
    for (const aj of articleJobs) {
      await ctx.db.delete(aj._id);
    }
    await ctx.db.delete(id);
    return true;
  },
});

export const retryFromDlq = mutation({
  args: { id: v.id("jobs") },
  handler: async (ctx, { id }) => {
    const job = await ctx.db.get(id);
    if (!job || job.status !== "dead") return false;
    await ctx.db.patch(id, {
      status: "pending",
      retryCount: 0,
      errorMessage: undefined,
      completedAt: undefined,
      dlqAt: undefined,
    });
    return true;
  },
});
