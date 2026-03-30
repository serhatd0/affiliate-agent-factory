import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

export const config = {
  paths: {
    agents: resolve(rootDir, "agents"),
    workflows: resolve(rootDir, "workflows"),
    inputs: resolve(rootDir, "inputs"),
    outputs: resolve(rootDir, "outputs"),
    schemas: resolve(rootDir, "schemas"),
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY ?? "",
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    baseURL: process.env.OPENAI_BASE_URL ?? undefined,
  },
  wordpress: {
    url: process.env.WP_SITE_URL ?? "",
    user: process.env.WP_USERNAME ?? "",
    appPassword: process.env.WP_APP_PASSWORD ?? "",
  },
} as const;

export function isWordPressConfigured(): boolean {
  return !!(config.wordpress.url && config.wordpress.user && config.wordpress.appPassword);
}

export function validateConfig(): void {
  if (!config.openai.apiKey) {
    throw new Error(
      "OPENAI_API_KEY is required. Set it in .env or environment variables."
    );
  }
}
