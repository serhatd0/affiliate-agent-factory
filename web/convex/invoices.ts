import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const insert = mutation({
  args: {
    tenantId: v.id("tenants"),
    stripeInvoiceId: v.optional(v.string()),
    amount: v.number(),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("invoices", {
      tenantId: args.tenantId,
      stripeInvoiceId: args.stripeInvoiceId,
      amount: args.amount,
      status: args.status,
      createdAt: now,
    });
  },
});

export const listByTenant = query({
  args: { tenantId: v.id("tenants") },
  handler: async (ctx, { tenantId }) => {
    return await ctx.db
      .query("invoices")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenantId))
      .order("desc")
      .take(50);
  },
});
