import OpenAI from "openai";
import type { LLMProvider } from "./llmProvider.js";

export interface OpenAIProviderOptions {
  apiKey: string;
  model?: string;
  baseURL?: string;
}

/**
 * OpenAI-compatible provider for text generation.
 * Supports OpenRouter via baseURL (e.g. https://openrouter.ai/api/v1).
 */
export class OpenAIProvider implements LLMProvider {
  private client: OpenAI;
  private model: string;

  constructor(options: OpenAIProviderOptions) {
    this.client = new OpenAI({
      apiKey: options.apiKey,
      baseURL: options.baseURL,
    });
    this.model = options.model ?? "gpt-4o-mini";
  }

  async generate(prompt: string): Promise<string> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      messages: [{ role: "user", content: prompt }],
    });

    const content = completion.choices[0]?.message?.content;
    if (content == null) {
      throw new Error("OpenAI returned empty response");
    }

    return content;
  }
}
