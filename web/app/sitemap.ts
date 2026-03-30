import fs from "fs/promises";
import path from "path";

const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3002";

export default async function sitemap() {
  const projectRoot = path.resolve(process.cwd(), "..");
  const outputsDir = path.join(projectRoot, "outputs");

  let slugs: string[] = [];
  try {
    const files = await fs.readdir(outputsDir);
    slugs = files
      .filter((f) => f.endsWith(".json") && !f.startsWith("."))
      .map((f) => f.replace(".json", ""));
  } catch {
    // outputs dir may not exist
  }

  const blogUrls = slugs.map((slug) => ({
    url: `${baseUrl}/blog/${slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  return [
    { url: baseUrl, lastModified: new Date(), changeFrequency: "daily" as const, priority: 1 },
    { url: `${baseUrl}/blog`, lastModified: new Date(), changeFrequency: "daily" as const, priority: 0.9 },
    ...blogUrls,
  ];
}
