import fs from "fs-extra";
import { join } from "node:path";

export interface DebugOutputWriterOptions {
  outputsDir: string;
}

/**
 * Saves per-step outputs to outputs/debug/<slug>/ for debugging.
 */
export class DebugOutputWriter {
  private outputsDir: string;

  constructor(options: DebugOutputWriterOptions) {
    this.outputsDir = options.outputsDir;
  }

  async writeStep(slug: string, stepId: string, data: unknown): Promise<string> {
    const debugDir = join(this.outputsDir, "debug", slug);
    await fs.ensureDir(debugDir);
    const filePath = join(debugDir, `${stepId}.json`);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8");
    return filePath;
  }
}
