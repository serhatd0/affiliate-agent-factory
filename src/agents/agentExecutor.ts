import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { existsSync } from "node:fs";
import type { LLMProvider } from "../llm/llmProvider.js";
import { resolvePlaceholders } from "./placeholderResolver.js";

/** Maps agent names to file names (without .md) for normalization. */
const AGENT_NAME_MAP: Record<string, string> = {
  "product-grounder": "product-grounding-agent",
};

function resolveAgentFileName(agentName: string, agentsDir: string): string {
  const mapped = AGENT_NAME_MAP[agentName] ?? agentName;
  const primary = join(agentsDir, `${mapped}.md`);
  const fallback = join(agentsDir, `${agentName}.md`);
  if (existsSync(primary)) return primary;
  if (existsSync(fallback)) return fallback;
  return primary;
}

export interface AgentExecutorOptions {
  llmProvider: LLMProvider;
  agentsDir: string;
}

/**
 * Loads agent prompts, resolves placeholders, and sends to LLM.
 * Does NOT handle JSON parsing, validation, or retry — that's in the workflow runner.
 */
export class AgentExecutor {
  private llmProvider: LLMProvider;
  private agentsDir: string;

  constructor(options: AgentExecutorOptions) {
    this.llmProvider = options.llmProvider;
    this.agentsDir = options.agentsDir;
  }

  async execute(
    agentName: string,
    input: Record<string, unknown>
  ): Promise<string> {
    const promptPath = resolveAgentFileName(agentName, this.agentsDir);
    const rawPrompt = await readFile(promptPath, "utf-8");
    const { _retryInstruction, ...cleanInput } = input;
    const prompt =
      resolvePlaceholders(rawPrompt, cleanInput) +
      (typeof _retryInstruction === "string" ? _retryInstruction : "");
    return this.llmProvider.generate(prompt);
  }
}
