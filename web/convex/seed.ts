import { mutation } from "./_generated/server";
import { DEFAULT_TENANT_ID, DEFAULT_SITE_ID } from "./schema";

export const ensureDefaults = mutation({
  args: {},
  handler: async (ctx) => {
    let tenant = await ctx.db
      .query("tenants")
      .withIndex("by_slug", (q) => q.eq("slug", DEFAULT_TENANT_ID))
      .first();
    if (!tenant) {
      const now = Date.now();
      const tenantId = await ctx.db.insert("tenants", {
        slug: DEFAULT_TENANT_ID,
        name: "Default",
        plan: "free",
        status: "active",
        createdAt: now,
        updatedAt: now,
      });
      tenant = (await ctx.db.get(tenantId))!;
    }

    const sites = await ctx.db
      .query("sites")
      .withIndex("by_tenant", (q) => q.eq("tenantId", tenant!._id))
      .collect();
    const hasDefault = sites.some((s) => s.slug === DEFAULT_SITE_ID);
    if (!hasDefault) {
      const now = Date.now();
      await ctx.db.insert("sites", {
        slug: DEFAULT_SITE_ID,
        tenantId: tenant!._id,
        domain: "localhost",
        locale: "tr-TR",
        cmsType: "wordpress",
        permalinkMode: "post-name",
        createdAt: now,
      });
    }
    return { ok: true };
  },
});
