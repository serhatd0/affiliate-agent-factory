/**
 * Refresh Decision Engine: decide action type for content refresh.
 * no_action | patch_prices_only | patch_availability_only | full_regeneration
 * Deterministic - no AI.
 */

export type RefreshDecision =
  | "no_action"
  | "patch_prices_only"
  | "patch_availability_only"
  | "full_regeneration";

export interface RefreshDecisionInput {
  productUnavailable?: boolean;
  priceChangedPercent?: number;
  productCountDecreased?: boolean;
  newProductsAdded?: boolean;
  titleYearOutdated?: boolean;
  daysSinceUpdate?: number;
  priceChangeThreshold?: number;
  maxDaysSinceUpdate?: number;
}

export interface RefreshDecisionOutput {
  decision: RefreshDecision;
  reason: string;
}

/**
 * Decide refresh action. Not every refresh = full regeneration.
 */
export function decideRefreshAction(input: RefreshDecisionInput): RefreshDecisionOutput {
  const {
    productUnavailable = false,
    priceChangedPercent = 0,
    productCountDecreased = false,
    newProductsAdded = false,
    titleYearOutdated = false,
    daysSinceUpdate = 0,
    priceChangeThreshold = 10,
    maxDaysSinceUpdate = 365,
  } = input;

  if (productUnavailable) {
    return {
      decision: "patch_availability_only",
      reason: "One or more products became unavailable",
    };
  }

  if (productCountDecreased) {
    return {
      decision: "full_regeneration",
      reason: "Product count decreased - structure may need update",
    };
  }

  if (newProductsAdded) {
    return {
      decision: "full_regeneration",
      reason: "New products added - article needs regeneration",
    };
  }

  if (titleYearOutdated) {
    return {
      decision: "full_regeneration",
      reason: "Title year is outdated",
    };
  }

  if (daysSinceUpdate >= maxDaysSinceUpdate) {
    return {
      decision: "full_regeneration",
      reason: `Content not updated for ${daysSinceUpdate} days`,
    };
  }

  if (priceChangedPercent >= priceChangeThreshold) {
    return {
      decision: "patch_prices_only",
      reason: `Price changed by ${priceChangedPercent}%`,
    };
  }

  return {
    decision: "no_action",
    reason: "No refresh needed",
  };
}
