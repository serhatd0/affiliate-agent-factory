import { mutation } from "./_generated/server";
import { v } from "convex/values";

export const insert = mutation({
  args: {
    tenantId: v.optional(v.string()),
    actor: v.optional(v.string()),
    action: v.string(),
    resource: v.optional(v.string()),
    details: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    await ctx.db.insert("audit_log", {
      tenantId: args.tenantId,
      actor: args.actor,
      action: args.action,
      resource: args.resource,
      details: args.details,
      createdAt: now,
    });
    return true;
  },
});
