import { LLMProvider } from "./providers/interface";
import { NVIDIAProvider } from "./providers/nvidia";
import { MockProvider } from "./providers/mock";

class LLMProviderFactory {
  private providers = new Map<string, LLMProvider>();

  constructor() {
    this.registerProvider(new NVIDIAProvider());
    this.registerProvider(new MockProvider());
  }

  registerProvider(provider: LLMProvider) {
    this.providers.set(provider.name, provider);
  }

  getProvider(name: string): LLMProvider {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`LLM Provider '${name}' not found`);
    }

    if (!provider.isConfigured() && this.providers.has("mock")) {
      console.warn(`[LLM Factory] Provider '${name}' is not configured. Falling back to 'mock' provider.`);
      return this.providers.get("mock")!;
    }

    return provider;
  }
}

export const llmFactory = new LLMProviderFactory();
