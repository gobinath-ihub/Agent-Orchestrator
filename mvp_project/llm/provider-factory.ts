import { ILLMProvider } from "./interfaces/llm-provider.js";
import { NvidiaProvider } from "./providers/nvidia-provider.js";
import { GeminiProvider } from "./providers/gemini-provider.js";
import { OpenAIProvider } from "./providers/openai-provider.js";
import { AnthropicProvider } from "./providers/anthropic-provider.js";

export class ProviderFactory {
  static createProvider(providerName: string): ILLMProvider {
    switch (providerName) {
      case "NVIDIA NIM":
        return new NvidiaProvider();
      case "Gemini API":
        return new GeminiProvider();
      case "OpenAI API":
        return new OpenAIProvider();
      case "Anthropic API":
        return new AnthropicProvider();
      default:
        throw new Error(`Unsupported Provider: ${providerName}`);
    }
  }
}
