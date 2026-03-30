import fs from "fs-extra";
import { join } from "node:path";

export interface OutputWriterOptions {
  outputsDir: string;
}

export class OutputWriter {
  private outputsDir: string;

  constructor(options: OutputWriterOptions) {
    this.outputsDir = options.outputsDir;
  }

  async write(slug: string, data: object): Promise<string> {
    await fs.ensureDir(this.outputsDir);
    const filePath = join(this.outputsDir, `${slug}.json`);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf-8");
    return filePath;
  }
}
