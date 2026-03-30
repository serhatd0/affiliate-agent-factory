#!/usr/bin/env node
/**
 * Pipeline Worker: polls the queue and processes affiliate link jobs.
 * Uses Convex when CONVEX_URL is set, otherwise falls back to SQLite.
 * IMPORTANT: Proje kökünden çalıştırın: npm run worker
 */

import { config as loadDotenv } from "dotenv";
import { spawn } from "node:child_process";
import { resolve, join } from "node:path";

// Önce kök .env, sonra CONVEX_URL yoksa web/.env.local
loadDotenv({ path: resolve(process.cwd(), ".env") });
if (!process.env.CONVEX_URL && !process.env.NEXT_PUBLIC_CONVEX_URL) {
  loadDotenv({ path: join(process.cwd(), "web", ".env.local") });
}

const POLL_INTERVAL_MS = 5000;
const PROJECT_ROOT = resolve(process.cwd());
const CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY ?? "1", 10);

const useConvex = !!(process.env.CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL);

if (!useConvex) {
  console.warn(
    "[Worker] CONVEX_URL veya NEXT_PUBLIC_CONVEX_URL bulunamadı. SQLite kullanılacak.",
    "Web panelinden eklenen işler Convex'te ise worker bunları göremez. Kök .env veya web/.env.local'a Convex URL ekleyin."
  );
}

async function getQueue() {
  if (useConvex) {
    return await import("../convex/queue.js");
  }
  return await import("../queue/queueDb.js");
}

async function processNextJob(): Promise<boolean> {
  const queue = await getQueue();
  const job = await queue.getNextPendingJob();
  if (!job) return false;

  const claimed = await queue.claimJob(job.id);
  if (!claimed) return false;

  const isSingle = job.mode === "single" || !!job.keyword;

  if (isSingle) {
    console.log("[Worker] Processing single-article job", job.id, job.keyword);
  } else {
    console.log("[Worker] Processing cluster job", job.id, job.source_url);
  }

  const script = isSingle ? "run-workflow" : "run-cluster";
  const env: Record<string, string> = {
    ...process.env,
    JOB_ID: job.id,
    AFF_TENANT_ID: job.tenant_id ?? "default",
  };

  if (isSingle) {
    env.KEYWORD = job.keyword ?? "";
    env.AFFILIATE_LINKS = job.affiliate_links ?? "{}";
  } else {
    env.SOURCE_URL = job.source_url ?? "";
  }

  return new Promise((resolvePromise) => {
    const child = spawn("npm", ["run", script], {
      cwd: PROJECT_ROOT,
      env,
      shell: true,
      stdio: isSingle ? ["ignore", "pipe", "inherit"] : ["ignore", "inherit", "inherit"],
    });

    let stdout = "";
    if (isSingle && child.stdout) {
      child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    }

    child.on("close", async (code) => {
      if (code !== 0) {
        console.error("[Worker] Job", job.id, "failed with code", code);
        await queue.failJob(job.id, `Process exited with code ${code}`);
      } else if (isSingle) {
        const doneMatch = stdout.match(/\[AFF_DONE\](.+)/);
        let slug = job.keyword?.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") ?? "article";
        if (doneMatch) {
          try {
            const data = JSON.parse(doneMatch[1].trim()) as { slug?: string };
            if (data.slug) slug = data.slug;
          } catch { /* ignore */ }
        }
        const { join } = await import("node:path");
        const outputPath = join(PROJECT_ROOT, "outputs", `${slug}.json`);
        await queue.completeJob(job.id, 1, [outputPath], slug);
      }
      resolvePromise(true);
    });

    child.on("error", async (err) => {
      console.error("[Worker] Job", job.id, "error:", err.message);
      await queue.failJob(job.id, err.message);
      resolvePromise(true);
    });
  });
}

async function run(): Promise<void> {
  console.log("[Worker] Starting pipeline worker. Backend:", useConvex ? "Convex" : "SQLite");
  console.log("[Worker] Concurrency:", CONCURRENCY, "| Poll interval:", POLL_INTERVAL_MS, "ms");

  const queue = await getQueue();
  const reset = await queue.resetStaleJobs();
  if (reset > 0) {
    console.log("[Worker] Reset", reset, "stale processing job(s) to pending");
  }

  const workerLoop = async (): Promise<void> => {
    const processed = await processNextJob();
    if (!processed) {
      await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    }
    setImmediate(workerLoop);
  };

  for (let i = 0; i < CONCURRENCY; i++) {
    workerLoop();
  }
}

run().catch((err) => {
  console.error("[Worker] Fatal error:", err);
  process.exit(1);
});
