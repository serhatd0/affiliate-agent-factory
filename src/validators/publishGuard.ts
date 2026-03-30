/**
 * Publish guard: blocks publishing when safety conditions are not met.
 */

import type { GroundingAuditResult } from "./groundingAudit.js";

export interface ReviewOutput {
  approved?: boolean;
  critical_issues?: Array<{ type: string; location: string; evidence: string; reason: string }>;
  required_fixes_before_publish?: string[];
}

export interface PublishGuardResult {
  allowed: boolean;
  reason?: string;
  details?: string[];
}

export function checkPublishGuard(
  review: ReviewOutput | undefined,
  groundingAudit: GroundingAuditResult | undefined
): PublishGuardResult {
  const details: string[] = [];

  if (!review?.approved) {
    return {
      allowed: false,
      reason: "Review not approved",
      details: ["review_output.approved is not true"],
    };
  }

  const criticalIssues = review.critical_issues ?? [];
  if (criticalIssues.length > 0) {
    details.push(`critical_issues has ${criticalIssues.length} item(s)`);
  }

  const requiredFixes = review.required_fixes_before_publish ?? [];
  if (requiredFixes.length > 0) {
    details.push(`required_fixes_before_publish has ${requiredFixes.length} item(s)`);
  }

  if (groundingAudit && !groundingAudit.passed) {
    if (groundingAudit.unmatched_products.length > 0) {
      details.push(
        `unmatched_products (not in grounding): ${groundingAudit.unmatched_products.join(", ")}`
      );
    }
    if (groundingAudit.unverified_products_used.length > 0) {
      details.push(
        `unverified_products_used: ${groundingAudit.unverified_products_used.join(", ")}`
      );
    }
    if (groundingAudit.suspicious_model_names.length > 0) {
      details.push(
        `suspicious_model_names: ${groundingAudit.suspicious_model_names.join(", ")}`
      );
    }
  }

  const allowed =
    criticalIssues.length === 0 &&
    requiredFixes.length === 0 &&
    (!groundingAudit || groundingAudit.passed);

  return {
    allowed,
    reason: allowed ? undefined : "Publish safety checks failed",
    details: details.length > 0 ? details : undefined,
  };
}
