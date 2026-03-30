import { z } from "zod";

const researchOutputSchema = z.object({
  contentAngle: z.string().min(1),
  topicsToCover: z.array(z.string()).min(1),
  readerQuestions: z.array(z.string()).min(1),
  comparisonDimensions: z.array(z.string()).min(1),
  toneAndAudience: z.string().min(1),
  sourcesToCite: z.array(z.string()).min(1),
  summary: z.string().min(1),
});

const PLACEHOLDER_URL_PATTERNS = [
  /example\.com/i,
  /placeholder-domain\.com/i,
  /placeholder\.com/i,
];

function isValidCanonicalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return !PLACEHOLDER_URL_PATTERNS.some((p) => p.test(trimmed));
}

const productGroundingSpecsSchema = z.object({
  cpu: z.string().optional(),
  ram: z.string().optional(),
  storage: z.string().optional(),
  display: z.string().optional(),
});

const productGroundingItemSchema = z.object({
  name: z.string().min(1),
  brand: z.string().min(1),
  model: z.string().min(1),
  category: z.string().min(1),
  price_range: z.string().optional(),
  specs: productGroundingSpecsSchema.optional(),
  source_urls: z.array(z.string()).optional(),
  affiliate_url: z.string().optional(),
  verified: z.boolean(),
  verified_at: z.string().optional(),
  briefNote: z.string().optional(),
});

const productGroundingOutputSchema = z.object({
  products: z.array(productGroundingItemSchema).min(1),
});

const seoOutputSchema = z
  .object({
    slug: z.string().min(1),
    title: z.string().min(1),
    metaDescription: z.string().min(1),
    headings: z.array(z.string()).min(1),
    keywords: z.array(z.string()).min(1),
    canonicalUrl: z.string().optional(),
  })
  .refine(
    (data) => {
      if (data.canonicalUrl == null || data.canonicalUrl === "") return true;
      return isValidCanonicalUrl(data.canonicalUrl);
    },
    {
      message:
        "canonicalUrl must not use example.com, placeholder-domain.com, or placeholder.com. Omit if no real domain.",
      path: ["canonicalUrl"],
    }
  );

const productItemSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  bestFor: z.string().min(1),
  pros: z.array(z.string()).min(1),
  cons: z.array(z.string()).min(1),
  reasoning: z.string().min(1),
  affiliate_url: z.string().optional(),
});

const writerOutputSchema = z.object({
  slug: z.string().min(1),
  content: z.string().min(1),
  wordCount: z.number().min(2000),
  products: z.array(productItemSchema).min(1),
  sections: z
    .array(
      z.object({
        heading: z.string(),
        content: z.string(),
      })
    )
    .optional(),
});

const rejectionReasonSchema = z.object({
  type: z.string().min(1),
  location: z.string().min(1),
  evidence: z.string().min(1),
  reason: z.string().min(1),
});

const reviewOutputSchema = z
  .object({
    score: z.number().min(0).max(100),
    feedback: z.array(z.string()),
    suggestions: z.array(z.string()),
    approved: z.boolean(),
    rejectionReasons: z.array(rejectionReasonSchema),
    critical_issues: z.array(rejectionReasonSchema).optional().default([]),
    required_fixes_before_publish: z.array(z.string()).optional().default([]),
  })
  .refine(
    (data) => {
      if (data.approved) return data.rejectionReasons.length === 0;
      if (data.rejectionReasons.length < 1) return false;
      return data.rejectionReasons.every((r) => r.evidence.trim().length > 0);
    },
    {
      message:
        "If approved is true, rejectionReasons must be empty. If approved is false, rejectionReasons must contain at least one structured object with non-empty evidence.",
      path: ["rejectionReasons"],
    }
  );

const publisherBlockedRejectionSchema = z.object({
  type: z.string(),
  location: z.string(),
  evidence: z.string(),
  reason: z.string(),
});

const publisherSuccessSchema = z
  .object({
    slug: z.string().min(1),
    title: z.string().min(1),
    metaTitle: z.string().optional(),
    metaDescription: z.string().min(1),
    excerpt: z.string().optional(),
    markdown: z.string().optional(),
    html: z.string().optional(),
    faq: z.array(z.record(z.unknown())).optional(),
    tags: z.array(z.string()).optional(),
    categories: z.array(z.string()).optional(),
    schema: z.record(z.unknown()).optional(),
    publish_ready: z.boolean().optional(),
    publishedAt: z.string().optional(),
    finalContent: z.string().optional(),
    metadata: z
      .object({
        slug: z.string().optional(),
        title: z.string().optional(),
        metaDescription: z.string().optional(),
        publishedAt: z.string().optional(),
      })
      .optional(),
  })
  .refine(
    (data) => {
      const hasContent = (data.html?.length ?? 0) > 0 || (data.finalContent?.length ?? 0) > 0;
      return hasContent;
    },
    { message: "Must have html or finalContent", path: ["html"] }
  );

const publisherOutputSchema = z.union([
  z.object({
    status: z.literal("blocked"),
    reason: z.string(),
    rejectionReasons: z.array(publisherBlockedRejectionSchema),
  }),
  publisherSuccessSchema,
]);

const contentClusterItemSchema = z.object({
  keyword: z.string().min(1),
  title: z.string().min(1),
  brief: z.string().min(1),
});

const contentClusterOutputSchema = z.object({
  relatedArticles: z.array(contentClusterItemSchema).min(10).max(10),
});

const schemas: Record<string, z.ZodSchema> = {
  research: researchOutputSchema,
  seo_strategy: seoOutputSchema,
  content_cluster: contentClusterOutputSchema,
  product_grounding: productGroundingOutputSchema,
  writing: writerOutputSchema,
  review: reviewOutputSchema,
  publishing_package: publisherOutputSchema,
};

export type ResearchOutput = z.infer<typeof researchOutputSchema>;
export type SEOOutput = z.infer<typeof seoOutputSchema>;
export type WriterOutput = z.infer<typeof writerOutputSchema>;
export type ReviewOutput = z.infer<typeof reviewOutputSchema>;
export type PublisherOutput = z.infer<typeof publisherOutputSchema>;

export function validate(stepId: string, data: unknown): unknown {
  const schema = schemas[stepId];
  if (!schema) {
    throw new Error(`Unknown step ID: ${stepId}`);
  }
  return schema.parse(data);
}
