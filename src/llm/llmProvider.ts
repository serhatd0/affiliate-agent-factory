/**
 * Minimal LLM provider interface.
 * Implementations can extend with structured output (e.g. JSON mode) later.
 */
export interface LLMProvider {
  generate(prompt: string): Promise<string>;
}
