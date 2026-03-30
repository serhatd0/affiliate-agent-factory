import { readFile } from "node:fs/promises";
import { AgentExecutor } from "../agents/agentExecutor.js";
import { validate } from "../validators/schemaValidator.js";
import { validateYears } from "../validators/yearValidator.js";
import { validateContent } from "../validators/contentValidator.js";
import { validateStructure } from "../quality/structuralValidator.js";
import { checkTitleDiversity } from "../quality/titleDiversityGuard.js";
import { sanitizeContent } from "../quality/contentSanitizer.js";
import { injectCtas } from "../generation/ctaInjector.js";
import { injectInternalLinks } from "../seo/internalLinker.js";
import { validateTitleProductCount } from "../validators/titleCountValidator.js";
import { auditGrounding } from "../validators/groundingAudit.js";
import { checkPublishGuard } from "../validators/publishGuard.js";
import { validateWithJsonSchema } from "../validators/jsonSchemaValidator.js";
import { generateJsonLd } from "../utils/generateJsonLd.js";
import { normalizeProductNamesInContent } from "../utils/normalizeProductNamesInContent.js";
import { deduplicateHeadingsInContent } from "../utils/deduplicateHeadings.js";
import { cleanupHtml } from "../utils/htmlCleanup.js";
import { validateSeoAlignment } from "../utils/seoAlignment.js";
import { sanitizePublisherOutput } from "../utils/publishCleanup.js";
import { normalizeAffiliateUrl } from "../utils/normalizeAffiliateUrls.js";
import { detectSourceLocale } from "../utils/sourceLocaleDetector.js";
import { validateContentLanguage } from "../validators/languageValidator.js";
import { toProductGrounding } from "../source/toProductGrounding.js";
import { resolveKeywordSeedProducts, ExtractionError } from "../pipeline/index.js";
import { getProductNamesFromAffiliateLinks } from "../pipeline/productNameResolver.js";
import {
  generateTitleAndSlug,
  scoreTitle,
  shouldRegenerateTitle,
} from "../seo/index.js";
import type { NormalizedProduct } from "../source/types.js";
import type { ClusterArticleOutline } from "../cluster/types.js";
import type { OutputWriter } from "../storage/outputWriter.js";
import type { DebugOutputWriter } from "../storage/debugOutputWriter.js";
import { config, isWordPressConfigured } from "../../config/config.js";
import { publishToWordPress } from "../publishing/wordpressPublisher.js";

const MAX_RETRIES = 3;
const JSON_ONLY_INSTRUCTION =
  "\n\nRespond with valid JSON only. No markdown, no code blocks, no extra text.";
const PRODUCT_GROUNDING_RETRY =
  "\n\nCRITICAL: Your previous response had validation errors. The products array MUST contain at least 10 products for roundup articles. Return 10 or more products. Use valid JSON only.";
const WRITER_RETRY =
  "\n\nCRITICAL: Your previous response had validation errors. You MUST: (1) Use ONLY products from product_candidates—never invent products. (2) When Turkish: use Turkish headings (Kim Hangi Modeli Almalı, Satın Alırken Yapılan Hatalar, Bu Modelleri Nasıl Seçtik, Sonuç)—never English. (3) Add '👉 Ürünü İncele' (TR) or '👉 Check Price' (EN) under each product. (4) Never use denediğimiz/test ettiğimiz—use incelediğimiz/değerlendirdiğimiz. Return valid JSON. No markdown code blocks.";

export interface WorkflowStep {
  id: string;
  agent: string;
  inputs: Record<string, string>;
}

export interface WorkflowDefinition {
  name: string;
  steps: WorkflowStep[];
}

export interface WorkflowRunnerOptions {
  workflowPath: string;
  inputsPath: string;
  agentExecutor: AgentExecutor;
  outputWriter: OutputWriter;
  debugOutputWriter?: DebugOutputWriter;
  schemasDir?: string;
}

export interface KeywordInput {
  keyword: string;
  [key: string]: unknown;
}

function slugify(keyword: string): string {
  return keyword.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

function enhanceSeoTitleAndSlug(
  context: Record<string, unknown>,
  keyword: string,
  currentYear: string,
  localeConfig: { language: string }
): void {
  const seo = context.seo_strategy as { title?: string; slug?: string; metaDescription?: string } | undefined;
  const grounded = context.product_grounding as { products?: unknown[] } | undefined;
  if (!seo) return;

  const productCount = grounded?.products?.length;
  const existingTitle = seo.title ?? "";
  const score = scoreTitle(existingTitle, keyword, productCount);

  const shouldReplace =
    shouldRegenerateTitle(score) ||
    /^En İyi 10\s+/i.test(existingTitle) ||
    /^Top 10\s+Best\s+/i.test(existingTitle);

  const generated = generateTitleAndSlug({
    keyword,
    year: currentYear,
    language: localeConfig.language,
    productCount,
    countIsDeterministic: productCount != null && productCount > 0,
  });

  if (shouldReplace) {
    (seo as Record<string, unknown>).title = generated.seo_title;
    (seo as Record<string, unknown>).slug = generated.slug;
    console.log(`[Workflow] SEO title/slug enhanced: "${generated.title_pattern_used}" → ${generated.slug}`);
  } else {
    (seo as Record<string, unknown>).slug = generated.slug;
  }

  (seo as Record<string, unknown>).seo_title = generated.seo_title;
  (seo as Record<string, unknown>).meta_title = generated.meta_title;
  (seo as Record<string, unknown>).title_pattern_used = generated.title_pattern_used;
  if (generated.score) {
    (seo as Record<string, unknown>).title_score = generated.score;
  }
  context.slug = generated.slug;
}

function buildStepInput(
  inputsMapping: Record<string, string>,
  context: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [inputKey, contextKey] of Object.entries(inputsMapping)) {
    const value = context[contextKey];
    if (value !== undefined) {
      result[inputKey] = value;
    }
  }
  return result;
}

function extractJson(text: string): string {
  const trimmed = text.trim();
  const codeBlockMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (codeBlockMatch) {
    return codeBlockMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export class WorkflowRunner {
  private workflowPath: string;
  private inputsPath: string;
  private agentExecutor: AgentExecutor;
  private outputWriter: OutputWriter;
  private debugOutputWriter?: DebugOutputWriter;
  private schemasDir?: string;

  constructor(options: WorkflowRunnerOptions) {
    this.workflowPath = options.workflowPath;
    this.inputsPath = options.inputsPath;
    this.agentExecutor = options.agentExecutor;
    this.outputWriter = options.outputWriter;
    this.debugOutputWriter = options.debugOutputWriter;
    this.schemasDir = options.schemasDir;
  }

  async run(overrides?: {
    keyword?: string;
    affiliate_links?: Record<string, string>;
    source_url?: string;
    force_language?: string;
    force_locale?: string;
    /** Pre-extracted products from data pipeline - skips product_grounding agent, AI writes from this only */
    pipeline_products?: NormalizedProduct[];
    /** Cluster mode: synthetic research output - skips research step */
    cluster_research?: Record<string, unknown>;
    /** Cluster mode: context for internal linking */
    cluster_context?: { articleSlugs: string[]; currentKeyword: string; clusterMap: Record<string, string> };
    /** Cluster mode: outline with internalLinkSlots for current article */
    cluster_outline?: ClusterArticleOutline;
    /** Override workflow file path (e.g. for cluster workflow) */
    workflowPathOverride?: string;
  }): Promise<string> {
    const effectiveWorkflowPath = overrides?.workflowPathOverride ?? this.workflowPath;
    const workflowRaw = await readFile(effectiveWorkflowPath, "utf-8");
    const workflow: WorkflowDefinition = JSON.parse(workflowRaw);

    let keyword: string;
    let restInput: Record<string, unknown> = {};

    if (overrides?.keyword?.trim()) {
      keyword = overrides.keyword.trim();
    } else {
      const inputsRaw = await readFile(this.inputsPath, "utf-8");
      const inputsData = JSON.parse(inputsRaw) as KeywordInput[];
      const firstInput = inputsData[0];
      if (!firstInput?.keyword) {
        throw new Error("inputs/sample-keywords.json must contain at least one object with 'keyword'");
      }
      const { keyword: k, ...rest } = firstInput;
      keyword = k;
      restInput = rest;
    }
    const slug = slugify(keyword);
    const currentYear = new Date().getFullYear().toString();

    const source_url = overrides?.source_url ?? (restInput.source_url as string | undefined);
    const force_language = overrides?.force_language ?? (restInput.force_language as string | undefined);
    const force_locale = overrides?.force_locale ?? (restInput.force_locale as string | undefined);

    const locale_config = detectSourceLocale({ source_url, force_language, force_locale });
    console.log(`[Workflow] Locale: ${locale_config.language}/${locale_config.locale} (${locale_config.currency}, ${locale_config.market})`);

    const affiliate_links = overrides?.affiliate_links ?? restInput.affiliate_links as Record<string, string> | undefined;
    const pipeline_products = overrides?.pipeline_products;

    const affiliateLinksObj = affiliate_links ?? {};
    const allowed_product_names =
      Object.keys(affiliateLinksObj).length > 0
        ? getProductNamesFromAffiliateLinks(affiliateLinksObj)
        : [];

    const context: Record<string, unknown> = {
      keyword,
      slug,
      currentYear,
      affiliate_links: affiliateLinksObj,
      allowed_product_names,
      locale_config,
      pipeline_products,
      ...(overrides?.cluster_research && { cluster_research: overrides.cluster_research }),
      ...(overrides?.cluster_context && { cluster_context: overrides.cluster_context }),
      ...(overrides?.cluster_outline && { cluster_outline: overrides.cluster_outline }),
      ...restInput,
    } as Record<string, unknown>;

    if (overrides?.cluster_research && pipeline_products && pipeline_products.length > 0) {
      const grounded = toProductGrounding(pipeline_products, `${currentYear}-01-01`);
      context.product_grounding = validate("product_grounding", { products: grounded });
    }

    const outputKeys: string[] = [];

    for (const step of workflow.steps) {
      if (step.id === "publishing_package") {
        const review = context.review as {
          approved?: boolean;
          critical_issues?: Array<{ type: string; location: string; evidence: string; reason: string }>;
          required_fixes_before_publish?: string[];
          rejectionReasons?: Array<{ type: string; location: string; evidence: string; reason: string }>;
        } | undefined;
        const writing = context.writing as { content?: string; products?: Array<{ name: string }> } | undefined;
        const grounded = context.product_grounding as { products?: Array<{ name: string; model?: string; verified?: boolean }> } | undefined;
        const currentYearNum = parseInt(currentYear, 10);

        const groundingAudit =
          writing?.products && grounded?.products
            ? auditGrounding(writing.products, grounded.products, currentYearNum)
            : undefined;

        const langResult = writing?.content
          ? validateContentLanguage(writing.content, locale_config.language)
          : { valid: true, expected: locale_config.language, detected: "en", reason: undefined };
        if (!langResult.valid) {
          console.log(`[Workflow] Language mismatch: ${langResult.reason}`);
        }

        const pubTitle = (context.publishing_package as { title?: string })?.title ?? (context.seo_strategy as { title?: string })?.title;
        const titleDiversityResult = pubTitle ? checkTitleDiversity(pubTitle) : { allowed: true };
        if (!titleDiversityResult.allowed) {
          console.log(`[Workflow] Title diversity guard: ${titleDiversityResult.reason}`);
        }

        const guardResult = checkPublishGuard(review, groundingAudit);
        context.grounding_audit = groundingAudit;
        const blockedByLanguage = !langResult.valid;
        const blockedByTitleDiversity = !titleDiversityResult.allowed;
        const blockedByGuard = !guardResult.allowed;
        if (blockedByLanguage || blockedByTitleDiversity || blockedByGuard) {
          const reason = blockedByLanguage
            ? (langResult.reason ?? "Content language does not match source locale")
            : blockedByTitleDiversity
              ? (titleDiversityResult.reason ?? "Title diversity guard failed")
              : guardResult.reason;
          const details = [
            ...(blockedByLanguage ? [langResult.reason ?? "Content language mismatch"] : []),
            ...(blockedByTitleDiversity ? [titleDiversityResult.reason ?? "Title diversity guard"] : []),
            ...(guardResult.details ?? []),
          ];
          console.log(`[Workflow] Skipping publisher: ${reason}`, details);
          context.grounding_audit = groundingAudit;
          const rejectionReasons = [
            ...(review?.rejectionReasons ?? []),
            ...(blockedByLanguage ? [{ type: "language_mismatch", location: "writer_output.content", evidence: `detected: ${langResult.detected}`, reason: langResult.reason ?? "Content language does not match source locale" }] : []),
            ...(blockedByTitleDiversity ? [{ type: "title_diversity", location: "seo_strategy.title", evidence: pubTitle ?? "", reason: titleDiversityResult.reason ?? "Title diversity guard failed" }] : []),
            ...(blockedByGuard ? (guardResult.details ?? []).map((d) => ({ type: "publish_guard", location: "publishing_package", evidence: d, reason: d })) : []),
          ];
          const blockedOutput = {
            status: "blocked" as const,
            reason: reason ?? "Publish guard failed",
            rejectionReasons,
          };
          context.publishing_package = validate("publishing_package", blockedOutput);
          outputKeys.push("publishing_package");
          if (this.debugOutputWriter) {
            await this.debugOutputWriter.writeStep(slug, "grounding_audit", groundingAudit ?? {});
            await this.debugOutputWriter.writeStep(slug, "publish_guard", { ...guardResult, groundingAudit });
          }
          continue;
        }
      }

      if (step.id === "product_grounding" && pipeline_products && pipeline_products.length > 0) {
        const grounded = toProductGrounding(pipeline_products, `${currentYear}-01-01`);
        context.product_grounding = validate("product_grounding", { products: grounded });
        outputKeys.push("product_grounding");
        console.log(`[Workflow] Skipping product_grounding agent - using pipeline_products (${pipeline_products.length} products)`);
        if (this.debugOutputWriter) {
          await this.debugOutputWriter.writeStep(slug, "product_grounding", context.product_grounding);
        }
        continue;
      }

      if (step.id === "writing" && context.seo_strategy && context.product_grounding) {
        enhanceSeoTitleAndSlug(context, keyword, currentYear, locale_config);
      }

      if (step.id === "review") {
        const writingPre = context.writing as { content?: string; products?: Array<{ name: string; affiliate_url?: string }> } | undefined;
        const groundedPre = context.product_grounding as { products?: Array<{ name: string; category?: string }> } | undefined;
        const seoPre = context.seo_strategy as { title?: string; headings?: string[] } | undefined;
        if (writingPre?.content && groundedPre?.products) {
          const structuralResult = validateStructure({
            content: writingPre.content,
            articleTitle: seoPre?.title,
            productCount: groundedPre.products.length,
            writerProducts: writingPre.products,
            groundedProducts: groundedPre.products,
            seoHeadings: seoPre?.headings,
          });
          if (!structuralResult.valid) {
            const rejectionReasons = structuralResult.issues.map((i) => ({
              type: i.type,
              location: i.location,
              evidence: i.evidence,
              reason: i.reason,
            }));
            context.review = {
              approved: false,
              rejectionReasons,
            };
            outputKeys.push("review");
            console.log("[Workflow] Structural validation failed - skipping Review Agent:", structuralResult.issues.map((i) => i.reason).join("; "));
            if (this.debugOutputWriter) {
              await this.debugOutputWriter.writeStep(slug, "structural_validation", structuralResult);
            }
            continue;
          }
        }
      }

      const stepIndex = workflow.steps.indexOf(step) + 1;
      const totalSteps = workflow.steps.length;
      console.log(`[AFF_PROGRESS]${JSON.stringify({ stepId: step.id, stepIndex, totalSteps })}`);
      console.log(`[Workflow] Running step: ${step.id} (${step.agent})`);

      const stepInput = buildStepInput(step.inputs, context);
      let lastError: Error | null = null;

      for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
          const retryInstruction =
            attempt > 1
              ? step.id === "product_grounding"
                ? PRODUCT_GROUNDING_RETRY
                : step.id === "writing"
                  ? WRITER_RETRY
                  : JSON_ONLY_INSTRUCTION
              : undefined;
          const retryInput =
            retryInstruction ? { ...stepInput, _retryInstruction: retryInstruction } : stepInput;
          const rawResponse = await this.agentExecutor.execute(
            step.agent,
            retryInput
          );

          const jsonStr = extractJson(rawResponse);
          let parsed: unknown;
          try {
            parsed = JSON.parse(jsonStr) as unknown;
          } catch (parseErr) {
            throw new Error(`Invalid JSON: ${parseErr instanceof Error ? parseErr.message : String(parseErr)}`);
          }

          const validated = validate(step.id, parsed);

          if (this.schemasDir) {
            const jsonSchemaResult = await validateWithJsonSchema(step.id, validated, this.schemasDir);
            if (!jsonSchemaResult.valid && jsonSchemaResult.errors?.length) {
              console.log(`[Workflow] JSON Schema validation warnings for ${step.id}:`, jsonSchemaResult.errors);
            }
          }

          const outputKey = step.id;
          context[outputKey] = validated;
          outputKeys.push(outputKey);

          if (step.id === "product_grounding" && affiliate_links && Object.keys(affiliate_links).length > 0) {
            const pg = validated as { products?: Array<{ name: string; category?: string }> };
            const names = (pg.products ?? []).map((p) => p.name).filter(Boolean);
            if (names.length > 0) {
              try {
                const resolved = resolveKeywordSeedProducts(names, affiliate_links, {
                  keyword,
                  force_language: locale_config.language,
                  force_locale: locale_config.locale,
                });
                const grounded = toProductGrounding(resolved.products, `${currentYear}-01-01`);
                const merged = grounded.map((g) => {
                  const agentP = pg.products?.find((p) => p.name === g.name);
                  return { ...g, category: agentP?.category ?? g.category };
                });
                context.product_grounding = validate("product_grounding", { products: merged });
                console.log(`[Workflow] Resolved ${names.length} product names from affiliate_links (keyword_seed_mode)`);
              } catch (err) {
                if (err instanceof ExtractionError) {
                  throw new Error(`Product resolution failed: ${err.message}`);
                }
                throw err;
              }
            }
          }

          if (step.id === "writing") {
            const writing = context.writing as { content?: string; products?: Array<{ name?: string; affiliate_url?: string }> } | undefined;
            const grounded = context.product_grounding as { products?: Array<{ name: string; brand?: string; model?: string; affiliate_url?: string }> } | undefined;
            const seo = context.seo_strategy as { title?: string } | undefined;
            if (writing?.content) {
              let content = writing.content;
              const localeLang = locale_config.language;
              const { content: sanitized, replacements } = sanitizeContent({ content, language: localeLang });
              if (replacements.length > 0) {
                content = sanitized;
                console.log("[Workflow] Content sanitizer: replaced", replacements.map((r) => `"${r.from}"→"${r.to}"`).join(", "));
              }
              if (grounded?.products?.length) {
                content = normalizeProductNamesInContent(content, grounded.products);
              }
              const { content: deduped, replaced } = deduplicateHeadingsInContent(content, seo?.title);
              if (replaced.length > 0) {
                content = deduped;
                console.log("[Workflow] Heading deduplication: replaced", replaced.map((r) => `"${r.from}"→"${r.to}"`).join(", "));
              }
              const productsForCta = (writing.products ?? grounded?.products ?? []).map((p) => ({
                name: (p as { name?: string }).name ?? (p as { name: string }).name,
                affiliate_url: (p as { affiliate_url?: string }).affiliate_url,
              }));
              if (productsForCta.length > 0) {
                const { content: withCtas, injectedCount } = injectCtas({
                  content,
                  products: productsForCta,
                  language: localeLang,
                });
                content = withCtas;
              if (injectedCount > 0) {
                console.log("[Workflow] CTA injector: added", injectedCount, "CTAs");
              }
              }
              const clusterCtx = overrides?.cluster_context;
              const clusterOutline = overrides?.cluster_outline;
              if (clusterCtx && clusterOutline?.internalLinkSlots?.length) {
                let contentWithPlaceholders = content;
                const hasPlaceholders = clusterOutline.internalLinkSlots.some((s) =>
                  content.includes(s.placeholder) || content.includes(`{{internal_link:${s.slotId}}}`)
                );
                if (!hasPlaceholders) {
                  const placeholdersBlock = clusterOutline.internalLinkSlots
                    .map((s) => `{{internal_link:${s.slotId}}}`)
                    .join(" ");
                  const isTr = locale_config.language === "tr";
                  const intro = isTr ? "<p>İlgili rehberlerimiz: " : "<p>Related guides: ";
                  const insertBefore = isTr ? /<h2[^>]*>Sonuç<\/h2>/i : /<h2[^>]*>Conclusion<\/h2>/i;
                  const match = contentWithPlaceholders.match(insertBefore);
                  if (match && match.index !== undefined) {
                    contentWithPlaceholders =
                      contentWithPlaceholders.slice(0, match.index) +
                      intro + placeholdersBlock + "</p>\n\n" +
                      contentWithPlaceholders.slice(match.index);
                  } else {
                    contentWithPlaceholders += "\n\n" + intro + placeholdersBlock + "</p>";
                  }
                  content = contentWithPlaceholders;
                }
                const { content: withLinks, injectedCount: linkCount } = injectInternalLinks({
                  content,
                  slots: clusterOutline.internalLinkSlots,
                  clusterMap: clusterCtx.clusterMap,
                });
                content = withLinks;
                if (linkCount > 0) {
                  console.log("[Workflow] Internal linker: added", linkCount, "cluster links");
                }
              }
              content = cleanupHtml(content);
              (context.writing as Record<string, unknown>).content = content;
              if (writing.products) {
                for (const p of writing.products as Array<{ affiliate_url?: string }>) {
                  if (p.affiliate_url) (p as Record<string, unknown>).affiliate_url = normalizeAffiliateUrl(p.affiliate_url);
                }
              }
              if (grounded?.products) {
                for (const p of grounded.products) {
                  if (p.affiliate_url) (p as Record<string, unknown>).affiliate_url = normalizeAffiliateUrl(p.affiliate_url);
                }
              }
            }
          }

          if (this.debugOutputWriter) {
            await this.debugOutputWriter.writeStep(slug, step.id, validated);
          }

          if (step.id === "review") {
            const review = context.review as {
              approved?: boolean;
              rejectionReasons?: Array<{ type: string; location: string; evidence: string; reason: string }>;
            };
            let mergedReasons = [...(review.rejectionReasons ?? [])];

            const currentYearNum = parseInt(currentYear, 10);
            const seoReview = context.seo_strategy as { title?: string; headings?: string[] } | undefined;
            const writingReview = context.writing as { content?: string; products?: Array<{ name: string }> } | undefined;
            const groundedReview = context.product_grounding as { products?: Array<{ name: string }> } | undefined;

            const yearSources: Array<{ name: string; text: string; context: "editorial" | "content" }> = [];
            if (seoReview?.title) yearSources.push({ name: "seo_output.title", text: seoReview.title, context: "editorial" });
            if (writingReview?.content) yearSources.push({ name: "writer_output.content", text: writingReview.content, context: "content" });
            const yearResult = validateYears(yearSources, currentYearNum, groundedReview?.products);
            if (!yearResult.valid) {
              mergedReasons = [...mergedReasons, ...yearResult.issues];
              console.log(`[Workflow] Year validation failed:`, yearResult.issues.map((i) => i.reason).join("; "));
            }

            const titleCountResult = validateTitleProductCount(
              seoReview?.title ?? "",
              groundedReview?.products?.length ?? 0,
              writingReview?.products?.length ?? 0
            );
            if (!titleCountResult.valid) {
              mergedReasons = [...mergedReasons, ...titleCountResult.issues];
              console.log(`[Workflow] Title-product count mismatch:`, titleCountResult.issues.map((i) => i.reason).join("; "));
              if (titleCountResult.correctedTitle && context.seo_strategy) {
                (context.seo_strategy as Record<string, unknown>).title = titleCountResult.correctedTitle;
                console.log(`[Workflow] Auto-corrected title to: ${titleCountResult.correctedTitle}`);
              }
            }

            if (writingReview?.content && writingReview?.products) {
              const contentResult = validateContent(
                writingReview.content,
                writingReview.products,
                groundedReview?.products,
                seoReview?.title,
                locale_config.language
              );
              if (!contentResult.valid) {
                mergedReasons = [...mergedReasons, ...contentResult.issues];
                console.log(`[Workflow] Content validation failed:`, contentResult.issues.map((i) => i.reason).join("; "));
              }
            }

            const seoHeadings = seoReview?.headings ?? [];
            if (seoHeadings.length > 0 && writingReview?.content) {
              const seoAlign = validateSeoAlignment(seoHeadings, writingReview.content);
              if (!seoAlign.valid && seoAlign.missingSections.length > 0) {
                console.log(`[Workflow] SEO alignment: missing sections`, seoAlign.missingSections);
                const reviewWithSuggestions = context.review as { suggestions?: string[] };
                const existing = (reviewWithSuggestions.suggestions ?? []) as string[];
                context.review = { ...reviewWithSuggestions, suggestions: [...existing, ...seoAlign.suggestions] };
              }
            }

            if (mergedReasons.length > (review.rejectionReasons ?? []).length) {
              context.review = {
                ...review,
                approved: false,
                rejectionReasons: mergedReasons,
              };
            }
          }

          if (step.id === "publishing_package") {
            const pub = context.publishing_package as {
              status?: string;
              finalContent?: string;
              html?: string;
              slug?: string;
              title?: string;
              metaTitle?: string;
              metaDescription?: string;
              excerpt?: string;
              faq?: Array<{ question: string; answer: string }>;
              publishedAt?: string;
              schema?: object;
            } | undefined;
            const contentToCheck = pub?.html ?? pub?.finalContent;
            if (contentToCheck) {
              const currentYearNum = parseInt(currentYear, 10);
              const grounded = context.product_grounding as { products?: Array<{ name: string }> } | undefined;
              const pubYearSources: Array<{ name: string; text: string; context: "editorial" | "content" }> = [];
              const pubTitle = (pub?.metaTitle ?? pub?.title) as string | undefined;
              const pubMetaDesc = pub?.metaDescription as string | undefined;
              if (pubTitle) pubYearSources.push({ name: "publisher_output.title", text: pubTitle, context: "editorial" });
              if (pubMetaDesc) pubYearSources.push({ name: "publisher_output.metaDescription", text: pubMetaDesc, context: "editorial" });
              pubYearSources.push({ name: "publisher_output.html", text: contentToCheck, context: "content" });
              const yearResult = validateYears(pubYearSources, currentYearNum, grounded?.products);
              if (!yearResult.valid) {
                console.log(`[Workflow] Year validation failed on finalContent:`, yearResult.issues.map((i) => i.reason).join("; "));
                const blockedOutput = {
                  status: "blocked" as const,
                  reason: "Year validation failed on published content",
                  rejectionReasons: yearResult.issues,
                };
                context.publishing_package = validate("publishing_package", blockedOutput);
              } else if (pub && pub.status !== "blocked") {
                const sanitized = sanitizePublisherOutput(pub as Record<string, unknown>) as typeof pub;
                Object.assign(pub, sanitized);
                const writing = context.writing as { products?: Array<{ name: string; category?: string; bestFor?: string; pros?: string[]; cons?: string[]; reasoning?: string; affiliate_url?: string }> } | undefined;
                const grounded = context.product_grounding as { products?: Array<{ name: string; brand?: string; model?: string; price_range?: string }> } | undefined;
                const seo = context.seo_strategy as { canonicalUrl?: string } | undefined;
                const jsonLd = generateJsonLd({
                  publisher: pub,
                  writerProducts: writing?.products ?? [],
                  productGrounding: grounded?.products,
                  canonicalUrl: seo?.canonicalUrl,
                  locale: locale_config.locale,
                });
                const hasValidSchema = jsonLd && typeof jsonLd === "object" && "@graph" in jsonLd && Array.isArray((jsonLd as { "@graph"?: unknown })["@graph"]);
                if (hasValidSchema) {
                  (pub as Record<string, unknown>).schema = jsonLd;
                } else {
                  delete (pub as Record<string, unknown>).schema;
                }
              }
            }
          }

          console.log(`[Workflow] Step ${step.id} completed`);
          break;
        } catch (err) {
          lastError = err instanceof Error ? err : new Error(String(err));
          console.log(
            `[Workflow] Step ${step.id} attempt ${attempt}/${MAX_RETRIES} failed:`,
            lastError.message
          );
          if (attempt === MAX_RETRIES) {
            throw new Error(
              `Step ${step.id} failed after ${MAX_RETRIES} attempts: ${lastError.message}`
            );
          }
        }
      }
    }

    const stepToOutputKey: Record<string, string> = {
      research: "research_output",
      seo_strategy: "seo_output",
      content_cluster: "content_cluster_output",
      product_grounding: "product_grounding_output",
      writing: "writer_output",
      review: "review_output",
      publishing_package: "publisher_output",
    };

    const finalSlug = (context.slug as string) ?? slug;
    const normalizedOutput: Record<string, unknown> = {
      keyword,
      slug: finalSlug,
      locale_config,
      ...Object.fromEntries(
        outputKeys.map((k) => [stepToOutputKey[k] ?? `${k}_output`, context[k]])
      ),
    };
    if (context.grounding_audit) {
      normalizedOutput.grounding_audit = context.grounding_audit;
    }

    const writerProducts = (normalizedOutput.writer_output as { products?: Array<{ name?: string }> })?.products;
    const groundedProducts = (normalizedOutput.product_grounding_output as { products?: Array<{ name?: string; image?: string }> })?.products;
    const pipelineProducts = context.pipeline_products as Array<{ canonical_name?: string; display_title?: string; image?: string }> | undefined;
    const clusterContext = context.cluster_context as { articleSlugs?: string[]; currentKeyword?: string } | undefined;

    let featuredImage: string | undefined;
    const firstWriterProductName = writerProducts?.[0]?.name?.trim();
    if (firstWriterProductName) {
      const w = firstWriterProductName.toLowerCase();
      const match = (p: { name?: string; image?: string }) => {
        if (!p.image) return false;
        const pName = (p.name ?? "").toLowerCase();
        if (!pName) return false;
        return w.includes(pName.slice(0, 30)) || pName.includes(w.slice(0, 30));
      };
      const groundedMatch = groundedProducts?.find(match);
      if (groundedMatch?.image) {
        featuredImage = groundedMatch.image;
      } else {
        const pipelineMatch = pipelineProducts?.find((p) => {
          if (!p.image) return false;
          const pName = (p.canonical_name || p.display_title || "").toLowerCase();
          return pName && (w.includes(pName.slice(0, 30)) || pName.includes(w.slice(0, 30)));
        });
        featuredImage = pipelineMatch?.image;
      }
    }
    if (!featuredImage && pipelineProducts?.[0]?.image) {
      if (clusterContext?.articleSlugs?.length && clusterContext?.currentKeyword && pipelineProducts.length > 1) {
        const currentSlug = slugify(clusterContext.currentKeyword);
        const idx = clusterContext.articleSlugs.findIndex((s) => s === currentSlug);
        if (idx >= 0) {
          const rotIdx = idx % pipelineProducts.length;
          featuredImage = pipelineProducts[rotIdx]?.image;
        }
      }
      if (!featuredImage) {
        featuredImage = pipelineProducts[0].image;
      }
    }
    if (featuredImage) {
      normalizedOutput.featured_image = featuredImage;
    }

    normalizedOutput.tenant_id = process.env.AFF_TENANT_ID?.trim() || "default";

    const filePath = await this.outputWriter.write(finalSlug, normalizedOutput);
    console.log(`[Workflow] Output written to ${filePath}`);

    if (isWordPressConfigured()) {
      const pub = normalizedOutput.publisher_output as Record<string, unknown> | undefined;
      const seo = normalizedOutput.seo_output as Record<string, unknown> | undefined;
      const writer = normalizedOutput.writer_output as Record<string, unknown> | undefined;
      const title =
        (pub?.title as string) ??
        (seo?.title as string) ??
        (writer?.slug as string) ??
        finalSlug;
      const html =
        (pub?.html as string) ??
        (pub?.finalContent as string) ??
        (writer?.content as string) ??
        "";
      const excerpt =
        (pub?.excerpt as string) ?? (seo?.metaDescription as string) ?? "";
      const featuredImage = normalizedOutput.featured_image as string | undefined;
      try {
        const result = await publishToWordPress(
          {
            title,
            content: html,
            excerpt,
            postStatus: "publish",
            ...(featuredImage && { featuredImageUrl: featuredImage }),
          },
          {
            url: config.wordpress.url,
            user: config.wordpress.user,
            appPassword: config.wordpress.appPassword,
          }
        );
        if (result.success) {
          console.log(`[Workflow] WordPress'e yayında aktarıldı: ${result.postUrl ?? result.postId}`);
        } else {
          console.warn(`[Workflow] WordPress aktarım hatası: ${result.error}`);
        }
      } catch (err) {
        console.warn("[Workflow] WordPress aktarımı atlandı:", err instanceof Error ? err.message : err);
      }
    }

    return filePath;
  }
}
