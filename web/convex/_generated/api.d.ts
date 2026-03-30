/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as apiKeys from "../apiKeys.js";
import type * as articleJobs from "../articleJobs.js";
import type * as articles from "../articles.js";
import type * as audit from "../audit.js";
import type * as billing from "../billing.js";
import type * as invoices from "../invoices.js";
import type * as jobs from "../jobs.js";
import type * as publishTargets from "../publishTargets.js";
import type * as seed from "../seed.js";
import type * as sites from "../sites.js";
import type * as subscriptions from "../subscriptions.js";
import type * as tenantMemberships from "../tenantMemberships.js";
import type * as tenants from "../tenants.js";
import type * as users from "../users.js";
import type * as webhookTemplates from "../webhookTemplates.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  apiKeys: typeof apiKeys;
  articleJobs: typeof articleJobs;
  articles: typeof articles;
  audit: typeof audit;
  billing: typeof billing;
  invoices: typeof invoices;
  jobs: typeof jobs;
  publishTargets: typeof publishTargets;
  seed: typeof seed;
  sites: typeof sites;
  subscriptions: typeof subscriptions;
  tenantMemberships: typeof tenantMemberships;
  tenants: typeof tenants;
  users: typeof users;
  webhookTemplates: typeof webhookTemplates;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
