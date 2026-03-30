/**
 * Content Regeneration Trigger: trigger regeneration based on refresh decision.
 * Deterministic - no AI.
 */

import { decideRefreshAction, type RefreshDecision } from "./refreshDecisionEngine.js";

export interface RegenerationTriggerInput {
  productUnavailable?: boolean;
  priceChangedPercent?: number;
  productCountDecreased?: boolean;
  newProductsAdded?: boolean;
  titleYearOutdated?: boolean;
  daysSinceUpdate?: number;
  priceChangeThreshold?: number;
  maxDaysSinceUpdate?: number;
}

export interface RegenerationTriggerOutput {
  shouldTrigger: boolean;
  decision: RefreshDecision;
  reason: string;
}

/**
 * Determine if content regeneration should be triggered.
 */
export function shouldTriggerRegeneration(
  input: RegenerationTriggerInput
): RegenerationTriggerOutput {
  const result = decideRefreshAction({
    productUnavailable: input.productUnavailable,
    priceChangedPercent: input.priceChangedPercent,
    productCountDecreased: input.productCountDecreased,
    newProductsAdded: input.newProductsAdded,
    titleYearOutdated: input.titleYearOutdated,
    daysSinceUpdate: input.daysSinceUpdate,
    priceChangeThreshold: input.priceChangeThreshold,
    maxDaysSinceUpdate: input.maxDaysSinceUpdate,
  });

  const shouldTrigger = result.decision !== "no_action";

  return {
    shouldTrigger,
    decision: result.decision,
    reason: result.reason,
  };
}
