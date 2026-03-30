import { spawn } from "child_process";
import path from "path";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { getPlanLimits, isUnlimited } from "@config/plans";
import { DEFAULT_TENANT_ID } from "@/convex/schema";
import { getTenantFromRequest } from "@/lib/tenantFromRequest";

async function runPrepareInput(
  projectRoot: string,
  sourceUrl: string
): Promise<{ keyword?: string; affiliate_links?: Record<string, string> } | null> {
  return new Promise((resolve) => {
    const child = spawn("npm", ["run", "prepare-input"], {
      cwd: projectRoot,
      env: { ...process.env, SOURCE_URL: sourceUrl },
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    child.stdout?.on("data", (chunk) => { stdout += chunk.toString(); });
    child.on("close", (code) => {
      if (code === 0) {
        try {
          resolve(JSON.parse(stdout.trim()));
        } catch {
          resolve(null);
        }
      } else {
        resolve(null);
      }
    });
    child.on("error", () => resolve(null));
  });
}

const STEP_LABELS: Record<string, string> = {
  research: "Araştırma",
  seo_strategy: "SEO Stratejisi",
  content_cluster: "İçerik Kümesi",
  product_grounding: "Ürün Eşleme",
  writing: "Yazım",
  review: "İnceleme",
  publishing_package: "Yayınlama",
};

function emitLine(controller: ReadableStreamDefaultController<Uint8Array>, obj: object) {
  controller.enqueue(new TextEncoder().encode(JSON.stringify(obj) + "\n"));
}

export async function POST(request: Request) {
  let body: {
    keyword?: string;
    affiliate_links?: Record<string, string>;
    source_url?: string;
    stream?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body. Expected { keyword?: string, affiliate_links?: object, source_url?: string }" }),
      { status: 400 }
    );
  }

  // Next.js web/ içinde çalışır; run-workflow kök package.json'da
  const projectRoot = path.resolve(process.cwd(), "..");
  const streamProgress = body.stream !== false;

  let keyword = body.keyword?.trim();
  let affiliate_links = body.affiliate_links && typeof body.affiliate_links === "object"
    ? body.affiliate_links
    : undefined;

  if (body.source_url?.trim() && (!keyword || !affiliate_links)) {
    const prepared = await runPrepareInput(projectRoot, body.source_url.trim());
    if (prepared) {
      keyword = keyword || prepared.keyword?.trim();
      affiliate_links = affiliate_links || prepared.affiliate_links;
    }
  }

  if (!keyword) {
    return new Response(
      JSON.stringify({ error: "keyword is required (or provide source_url for auto-prepare)" }),
      { status: 400 }
    );
  }

  const tenantId =
    (body as { tenant_id?: string })?.tenant_id?.trim() ||
    (await getTenantFromRequest(request));
  const client = getConvexServerClient();
  const [plan, usedThisMonth] = await Promise.all([
    client.query(api.tenants.getPlan, { tenantId }),
    client.query(api.billing.getArticlesUsedThisMonth, { tenantId }),
  ]);
  const limits = getPlanLimits(plan);
  const limit = limits.articles_per_month;
  const allowed = isUnlimited(plan) || usedThisMonth + 1 <= limit;
  if (!allowed) {
    return new Response(
      JSON.stringify({
        error: "plan_limit_exceeded",
        message: `Plan limiti aşıldı. Bu ay ${usedThisMonth}/${limit} makale kullanıldı.`,
        used: usedThisMonth,
        limit,
        plan,
      }),
      { status: 403 }
    );
  }

  const env = {
    ...process.env,
    KEYWORD: keyword,
    AFFILIATE_LINKS: affiliate_links ? JSON.stringify(affiliate_links) : undefined,
    AFF_TENANT_ID: tenantId,
  };

  if (!streamProgress) {
    return new Promise<Response>((resolve) => {
      const child = spawn("npm", ["run", "run-workflow"], {
        cwd: projectRoot,
        env,
        shell: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      child.stdout?.on("data", (chunk) => { stdout += chunk.toString(); });
      child.stderr?.on("data", (chunk) => { stderr += chunk.toString(); });
      child.on("close", (code) => {
        if (code === 0) {
          // Billing insert run-workflow script içinde yapılıyor (daha güvenilir)
          let slug = keyword!.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
          const doneMatch = stdout.match(/\[AFF_DONE\](.+)/);
          if (doneMatch) {
            try {
              const data = JSON.parse(doneMatch[1].trim()) as { slug?: string };
              if (data.slug) slug = data.slug;
            } catch {
              // ignore
            }
          }
          resolve(new Response(JSON.stringify({ success: true, slug, message: "Workflow completed successfully" }), {
            headers: { "Content-Type": "application/json" },
          }));
        } else {
          resolve(new Response(JSON.stringify({
            success: false,
            error: "Workflow failed",
            details: stderr || stdout,
          }), { status: 500, headers: { "Content-Type": "application/json" } }));
        }
      });
      child.on("error", (err) => {
        resolve(new Response(JSON.stringify({
          success: false,
          error: "Failed to start workflow",
          details: err.message,
        }), { status: 500, headers: { "Content-Type": "application/json" } }));
      });
    });
  }

  const slugBase = keyword.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const child = spawn("npm", ["run", "run-workflow"], {
        cwd: projectRoot,
        env,
        shell: true,
        stdio: ["ignore", "pipe", "pipe"],
      });

      let buffer = "";
      let actualSlug = slugBase;
      child.stdout?.on("data", (chunk: Buffer) => {
        buffer += chunk.toString();
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const progressMatch = line.match(/\[AFF_PROGRESS\](.+)/);
          if (progressMatch) {
            try {
              const prog = JSON.parse(progressMatch[1].trim()) as { stepId?: string; stepIndex?: number; totalSteps?: number };
              const stepLabel = prog.stepId ? (STEP_LABELS[prog.stepId] ?? prog.stepId) : "";
              const percent = prog.totalSteps && prog.stepIndex
                ? Math.round((prog.stepIndex / prog.totalSteps) * 100)
                : 0;
              emitLine(controller, {
                type: "progress",
                stepId: prog.stepId,
                stepLabel,
                stepIndex: prog.stepIndex,
                totalSteps: prog.totalSteps,
                percent,
              });
            } catch {
              // ignore parse errors
            }
          }
          const doneMatch = line.match(/\[AFF_DONE\](.+)/);
          if (doneMatch) {
            try {
              const data = JSON.parse(doneMatch[1].trim()) as { slug?: string };
              if (data.slug) actualSlug = data.slug;
            } catch {
              // ignore
            }
          }
        }
      });

      child.stderr?.on("data", () => {});

      child.on("close", (code) => {
        for (const line of buffer.split("\n")) {
          const doneMatch = line.match(/\[AFF_DONE\](.+)/);
          if (doneMatch) {
            try {
              const data = JSON.parse(doneMatch[1].trim()) as { slug?: string };
              if (data.slug) actualSlug = data.slug;
            } catch {
              // ignore
            }
          }
        }
        if (code === 0) {
          // Billing insert run-workflow script içinde yapılıyor (daha güvenilir)
          emitLine(controller, { type: "done", success: true, slug: actualSlug });
        } else {
          emitLine(controller, { type: "done", success: false, error: "Workflow başarısız" });
        }
        controller.close();
      });

      child.on("error", (err) => {
        emitLine(controller, { type: "done", success: false, error: err.message });
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
