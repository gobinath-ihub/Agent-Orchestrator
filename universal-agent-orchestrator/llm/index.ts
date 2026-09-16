import { LLMProvider } from "./providers/interface";
import { NVIDIAProvider } from "./providers/nvidia";
import { MockProvider } from "./providers/mock";
import { GeminiProvider } from "./providers/gemini";
import { ClaudeProvider } from "./providers/claude";

class LLMProviderFactory {
  private providers = new Map<string, LLMProvider>();

  constructor() {
    this.registerProvider(new NVIDIAProvider());
    this.registerProvider(new MockProvider());
    this.registerProvider(new GeminiProvider());
    this.registerProvider(new ClaudeProvider());
  }

  registerProvider(provider: LLMProvider) {
    this.providers.set(provider.name, provider);
  }

  getProvider(name: string): LLMProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`LLM Provider '${name}' not found`);
    }

    // We remove the strict isConfigured() fallback here because API keys can be provided 
    // dynamically at runtime via the agent's adapterConfig. The provider itself will throw 
    // if no key is available when executing an API call.

    return provider;
  }
}

export const llmFactory = new LLMProviderFactory();
