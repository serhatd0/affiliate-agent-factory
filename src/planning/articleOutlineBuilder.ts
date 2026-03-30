/**
 * Article Outline Builder: section-to-products mapping for writer.
 * Builds net outline from planner output.
 * Deterministic - no AI.
 */

export interface OutlineSection {
  heading: string;
  productNames: string[];
  type?: "intro" | "product" | "comparison" | "faq" | "conclusion";
}

export interface ArticleOutline {
  sections: OutlineSection[];
  internalLinkSlots?: Array<{
    type: "related-buying-guide" | "category-comparison" | "alternative-products" | "faq-supporting-article";
    slotId: string;
    placeholder: string;
  }>;
}

export interface ContentPlannerOutput {
  headingPlan?: string[];
  sections?: Array<{ heading: string; products?: string[] }>;
  articleType?: string;
  internalLinkSlots?: Array<{
    type: string;
    slotId: string;
    placeholder: string;
  }>;
}

/**
 * Build article outline from content planner output.
 * Maps each section to which products it contains.
 */
export function buildArticleOutline(plannerOutput: ContentPlannerOutput): ArticleOutline {
  const sections: OutlineSection[] = [];
  const plan = plannerOutput.sections ?? plannerOutput.headingPlan ?? [];

  for (const item of plan) {
    const heading = typeof item === "string" ? item : (item as { heading: string }).heading;
    const productNames = typeof item === "object" && "products" in item
      ? ((item as { products?: string[] }).products ?? [])
      : [];
    const type = typeof item === "object" && "type" in item
      ? (item as { type?: OutlineSection["type"] }).type
      : undefined;
    sections.push({
      heading,
      productNames,
      type: type ?? (productNames.length > 0 ? "product" : "intro"),
    });
  }

  const internalLinkSlots = plannerOutput.internalLinkSlots?.map((s) => ({
    type: s.type as "related-buying-guide" | "category-comparison" | "alternative-products" | "faq-supporting-article",
    slotId: s.slotId,
    placeholder: s.placeholder,
  }));

  return {
    sections,
    internalLinkSlots,
  };
}
