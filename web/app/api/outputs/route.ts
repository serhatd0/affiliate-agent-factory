import { NextResponse } from "next/server";
import { listAllOutputs } from "@/lib/articleSource";
import { getTenantFromRequest } from "@/lib/tenantFromRequest";

export async function GET(request: Request) {
  try {
    const tenantId = await getTenantFromRequest(request);
    const outputs = await listAllOutputs(tenantId);
    const outputsToReturn = outputs.map(({ mtime: _, ...o }) => o);
    return NextResponse.json({ outputs: outputsToReturn });
  } catch (err) {
    console.error("[Outputs API] Error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list outputs" },
      { status: 500 }
    );
  }
}
