import { NextResponse } from "next/server";
import { spawn } from "child_process";
import path from "path";
import { config } from "dotenv";
import { getConvexServerClient, api } from "@/lib/convexServer";
import { getPlanLimits, isUnlimited } from "@config/plans";
import { getTenantFromRequest } from "@/lib/tenantFromRequest";

export async function POST(request: Request) {
  let body: { source_url?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body. Expected { source_url: string }" },
      { status: 400 }
    );
  }

  const source_url = body.source_url?.trim();
  if (!source_url) {
    return NextResponse.json(
      { error: "source_url is required" },
      { status: 400 }
    );
  }

  const tenantId = await getTenantFromRequest(request);
  const client = getConvexServerClient();
  const [plan, usedThisMonth] = await Promise.all([
    client.query(api.tenants.getPlan, { tenantId }),
    client.query(api.billing.getArticlesUsedThisMonth, { tenantId }),
  ]);
  const limits = getPlanLimits(plan);
  const limit = limits.articles_per_month;
  const allowed = isUnlimited(plan) || usedThisMonth < limit;
  if (!allowed) {
    return NextResponse.json(
      {
        error: "plan_limit_exceeded",
        message: `Plan limiti aşıldı. Bu ay ${usedThisMonth}/${limit} makale kullanıldı. Keyword öneremezsiniz.`,
        used: usedThisMonth,
        limit,
        plan,
      },
      { status: 403 }
    );
  }

  const projectRoot = path.resolve(process.cwd(), "..");
  config({ path: path.join(projectRoot, ".env") });
  const env = { ...process.env, SOURCE_URL: source_url };

  return new Promise<NextResponse>((resolve) => {
    const child = spawn("npx", ["tsx", "src/prepareInputFromUrl.ts"], {
      cwd: projectRoot,
      env,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";

    child.stdout?.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("close", (code) => {
      const out = stdout.trim();
      const err = stderr.trim();

      function extractJson(text: string): string | null {
        const trimmed = text.trim();
        const codeBlock = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (codeBlock) return codeBlock[1].trim();
        const braceMatch = trimmed.match(/\{[\s\S]*\}/);
        if (braceMatch) return braceMatch[0];
        const lines = trimmed.split("\n");
        for (let i = lines.length - 1; i >= 0; i--) {
          const line = lines[i].trim();
          if (line.startsWith("{")) {
            const match = trimmed.slice(trimmed.indexOf(line)).match(/\{[\s\S]*\}/);
            if (match) return match[0];
          }
        }
        return null;
      }

      if (code === 0) {
        const jsonStr = extractJson(out);
        if (!jsonStr) {
          resolve(
            NextResponse.json(
              { error: "Invalid JSON from prepare-input", raw: out.slice(0, 500), stderr: err.slice(0, 200) },
              { status: 500 }
            )
          );
          return;
        }
        try {
          const data = JSON.parse(jsonStr) as { keyword?: string; affiliate_links?: Record<string, string>; error?: string };
          if (data.error) {
            resolve(NextResponse.json({ error: data.error }, { status: 500 }));
            return;
          }
          resolve(NextResponse.json(data));
        } catch {
          resolve(
            NextResponse.json(
              { error: "Invalid JSON from prepare-input", raw: jsonStr.slice(0, 500) },
              { status: 500 }
            )
          );
        }
      } else {
        let errMsg = err || out;
        try {
          const parsed = JSON.parse(out || err);
          errMsg = parsed.error || errMsg;
        } catch {
          /* ignore */
        }
        resolve(
          NextResponse.json(
            { error: "Prepare input failed", details: errMsg },
            { status: 500 }
          )
        );
      }
    });

    child.on("error", (err) => {
      resolve(
        NextResponse.json(
          { error: "Failed to run prepare-input", details: err.message },
          { status: 500 }
        )
      );
    });
  });
}
