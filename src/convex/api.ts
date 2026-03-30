/**
 * Convex API references for Node.js worker.
 * Uses makeFunctionReference instead of importing from web/convex/_generated/api.js
 * because that module relies on anyApi which may not work in Node.js worker context.
 */

import { makeFunctionReference } from "convex/server";

export const api = {
  jobs: {
    add: makeFunctionReference("jobs:add"),
    getById: makeFunctionReference("jobs:getById"),
    getNextPending: makeFunctionReference("jobs:getNextPending"),
    claim: makeFunctionReference("jobs:claim"),
    complete: makeFunctionReference("jobs:complete"),
    fail: makeFunctionReference("jobs:fail"),
    resetStale: makeFunctionReference("jobs:resetStale"),
    deleteJob: makeFunctionReference("jobs:deleteJob"),
    list: makeFunctionReference("jobs:list"),
  },
  articleJobs: {
    listByInputJob: makeFunctionReference("articleJobs:listByInputJob"),
    createPending: makeFunctionReference("articleJobs:createPending"),
    complete: makeFunctionReference("articleJobs:complete"),
    addWithOutputs: makeFunctionReference("articleJobs:addWithOutputs"),
  },
  articles: {
    insert: makeFunctionReference("articles:insert"),
  },
  tenants: {
    getPlan: makeFunctionReference("tenants:getPlan"),
  },
  audit: {
    insert: makeFunctionReference("audit:insert"),
  },
  billing: {
    insertEvent: makeFunctionReference("billing:insertEvent"),
    getArticlesUsedThisMonth: makeFunctionReference("billing:getArticlesUsedThisMonth"),
  },
};
