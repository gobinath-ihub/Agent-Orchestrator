import { ILLMProvider, ModelMetadata } from "../interfaces/llm-provider.js";
import { ProviderConfigManager } from "../provider-config.js";

export class AnthropicProvider implements ILLMProvider {
  private apiKey: string = "";

  async initialize(): Promise<void> {
    const key = ProviderConfigManager.getInstance().getApiKey("Anthropic API");
    if (key) {
      this.apiKey = key;
    }
  }

  private getApiKey(): string {
    const key = ProviderConfigManager.getInstance().getApiKey("Anthropic API");
    if (!key) throw new Error("Anthropic API Key is missing. Configure it in settings or .env.");
    return key;
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    const apiKey = this.getApiKey();
    const config = ProviderConfigManager.getInstance().getConfig();
    const model = config.selectedModel || "claude-3-5-sonnet-20240620";

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: model,
        system: systemPrompt,
        messages: [
          { role: "user", content: userPrompt }
        ],
        max_tokens: 4096,
        temperature: 0.2
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Anthropic API Error (${response.status}): ${errorText}`);
    }

    const data = (await response.json()) as any;
    return data.content[0].text;
  }

  async *stream(systemPrompt: string, userPrompt: string): AsyncIterableIterator<string> {
    throw new Error("Streaming not yet implemented for AnthropicProvider");
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Anthropic doesn't have a simple health endpoint without using tokens, 
      // but we can try a basic ping if one existed, or just assume ok if we have a key.
      return !!this.getApiKey();
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelMetadata[]> {
    return [
      { id: "claude-3-5-sonnet-20240620", provider: "Anthropic API", capabilities: ["Chat", "Reasoning"], status: "Active" },
      { id: "claude-3-opus-20240229", provider: "Anthropic API", capabilities: ["Chat", "Advanced"], status: "Active" },
      { id: "claude-3-haiku-20240307", provider: "Anthropic API", capabilities: ["Chat", "Fast"], status: "Active" }
    ];
  }

  async dispose(): Promise<void> {}
}
