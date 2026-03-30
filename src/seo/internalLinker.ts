/**
 * Internal Link Builder: inject links into internalLinkSlots.
 * Two-phase: Content Planner outputs slots, Internal Linker injects real links.
 * Deterministic - no AI.
 */

export interface InternalLinkSlot {
  type: "related-buying-guide" | "category-comparison" | "alternative-products" | "faq-supporting-article";
  slotId: string;
  placeholder: string;
  targetUrl?: string;
}

export interface InternalLinkSlotRef {
  type: InternalLinkSlot["type"];
  slotId: string;
  placeholder: string;
  targetKeyword?: string;
  targetSlug?: string;
  targetUrl?: string;
}

export interface InternalLinkerInput {
  content: string;
  slots: InternalLinkSlot[] | InternalLinkSlotRef[];
  linkMap?: Record<string, string>;
  /** Cluster mode: resolve targetSlug/targetKeyword to URL via clusterMap */
  clusterMap?: Record<string, string>;
}

export interface InternalLinkerOutput {
  content: string;
  injectedCount: number;
}

const SLOT_PLACEHOLDER_PREFIX = "{{internal_link:";
const SLOT_PLACEHOLDER_SUFFIX = "}}";

/**
 * Inject internal links into content at slot placeholders.
 */
export function injectInternalLinks(input: InternalLinkerInput): InternalLinkerOutput {
  const { content, slots, linkMap = {}, clusterMap = {} } = input;
  let result = content;
  let injectedCount = 0;

  for (const slot of slots) {
    const placeholder = slot.placeholder.startsWith(SLOT_PLACEHOLDER_PREFIX)
      ? slot.placeholder
      : `${SLOT_PLACEHOLDER_PREFIX}${slot.slotId}${SLOT_PLACEHOLDER_SUFFIX}`;

    let url =
      (slot as InternalLinkSlot).targetUrl ??
      (clusterMap[(slot as InternalLinkSlotRef).targetSlug ?? ""] ?? clusterMap[(slot as InternalLinkSlotRef).targetKeyword ?? ""]) ??
      linkMap[slot.slotId] ??
      linkMap[slot.placeholder];

    if (!url) continue;

    const anchorText = slot.type === "related-buying-guide" ? "İlgili rehber" : "Detaylı inceleme";
    const linkHtml = `<a href="${url}">${anchorText}</a>`;
    const regex = new RegExp(escapeRegex(placeholder), "g");
    const before = result;
    result = result.replace(regex, linkHtml);
    if (result !== before) injectedCount++;
  }

  return { content: result, injectedCount };
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
