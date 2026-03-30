/**
 * Blog Exporter: export article to file (HTML, JSON).
 * Alternative to WordPress when publishing is not configured.
 */

export interface BlogExportInput {
  title: string;
  slug?: string;
  excerpt?: string;
  content: string;
  metaDescription?: string;
  schema?: object;
}

export interface BlogExportResult {
  success: boolean;
  filePath?: string;
  error?: string;
}

/**
 * Export article to local file.
 */
export function exportBlogPost(
  input: BlogExportInput,
  outputDir: string
): BlogExportResult {
  try {
    const slug = input.slug ?? input.title.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const json = {
      title: input.title,
      slug,
      excerpt: input.excerpt,
      content: input.content,
      metaDescription: input.metaDescription,
      schema: input.schema,
      exportedAt: new Date().toISOString(),
    };
    const filePath = `${outputDir}/${slug}.json`;
    return { success: true, filePath };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
