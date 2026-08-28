import { ILLMProvider, ModelMetadata } from "../interfaces/llm-provider.js";
import { ProviderConfigManager } from "../provider-config.js";

export class OpenAIProvider implements ILLMProvider {
  private apiKey: string = "";

  async initialize(): Promise<void> {
    const key = ProviderConfigManager.getInstance().getApiKey("OpenAI API");
    if (key) {
      this.apiKey = key;
    }
  }

  private getApiKey(): string {
    const key = ProviderConfigManager.getInstance().getApiKey("OpenAI API");
    if (!key) throw new Error("OpenAI API Key is missing. Configure it in settings or .env.");
    return key;
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    const apiKey = this.getApiKey();
    const config = ProviderConfigManager.getInstance().getConfig();
    const model = config.selectedModel || "gpt-4o";

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.2
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API Error (${response.status}): ${errorText}`);
    }

    const data = (await response.json()) as any;
    return data.choices[0].message.content;
  }

  async *stream(systemPrompt: string, userPrompt: string): AsyncIterableIterator<string> {
    throw new Error("Streaming not yet implemented for OpenAIProvider");
  }

  async healthCheck(): Promise<boolean> {
    try {
      const apiKey = this.getApiKey();
      const response = await fetch("https://api.openai.com/v1/models", {
        headers: { "Authorization": `Bearer ${apiKey}` }
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<ModelMetadata[]> {
    return [
      { id: "gpt-4o", provider: "OpenAI API", capabilities: ["Chat", "Reasoning"], status: "Active" },
      { id: "gpt-4-turbo", provider: "OpenAI API", capabilities: ["Chat"], status: "Active" },
      { id: "gpt-3.5-turbo", provider: "OpenAI API", capabilities: ["Chat", "Fast"], status: "Active" }
    ];
  }

  async dispose(): Promise<void> {}
}
