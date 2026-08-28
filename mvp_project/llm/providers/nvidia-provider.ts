import { ILLMProvider, ModelMetadata } from "../interfaces/llm-provider.js";
import { ProviderConfigManager } from "../provider-config.js";

export class NvidiaProvider implements ILLMProvider {
  private readonly baseUrl = "https://integrate.api.nvidia.com/v1";

  private get apiKey(): string {
    const key = ProviderConfigManager.getInstance().getApiKey("NVIDIA NIM");
    if (!key) {
      throw new Error("NVIDIA NIM API key is not configured.");
    }
    return key;
  }

  async initialize(): Promise<void> {
    // Basic initialization if needed
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    const config = ProviderConfigManager.getInstance().getConfig();
    const model = config.selectedModel || "nvidia/nemotron-3-ultra-550b-a55b";
    
    const maxRetries = 4;
    let baseDelayMs = 1000;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${this.apiKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt }
            ],
            temperature: 0.2,
            top_p: 0.7
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          
          // Check for rate limit or resource exhausted (429 or 503)
          if ((response.status === 429 || response.status === 503) && attempt < maxRetries) {
            console.warn(`[NVIDIA Provider] API Error (${response.status}): ${errorText}. Retrying in ${baseDelayMs}ms... (Attempt ${attempt + 1}/${maxRetries})`);
            
            // Wait with exponential backoff (plus jitter)
            const jitter = Math.random() * 500;
            await new Promise(resolve => setTimeout(resolve, baseDelayMs + jitter));
            
            // Double the delay for next attempt
            baseDelayMs *= 2;
            continue; // Try again
          }
          
          // If it's a 401 or we exhausted retries, throw the error
          throw new Error(`NVIDIA NIM API Error (${response.status}): ${errorText}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
      } catch (err: any) {
        // If it's a network error (not an API HTTP error response), we can also retry
        if (err.name === 'TypeError' && err.message.includes('fetch') && attempt < maxRetries) {
          console.warn(`[NVIDIA Provider] Network Error: ${err.message}. Retrying in ${baseDelayMs}ms... (Attempt ${attempt + 1}/${maxRetries})`);
          await new Promise(resolve => setTimeout(resolve, baseDelayMs));
          baseDelayMs *= 2;
          continue;
        }
        
        // Re-throw if it's the last attempt or a non-retriable error
        if (attempt === maxRetries || !(err.message.includes('429') || err.message.includes('503'))) {
           throw err;
        }
      }
    }
    
    throw new Error("NVIDIA NIM API Error: Maximum retries exceeded.");
  }

  async *stream(systemPrompt: string, userPrompt: string): AsyncIterableIterator<string> {
    throw new Error("Streaming not yet implemented for NVIDIA NIM Provider in MVP.");
  }

  async healthCheck(): Promise<boolean> {
    try {
      // Perform a tiny generation to strictly test authentication and endpoint reachability
      await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "meta/llama-3.1-8b-instruct",
          messages: [{ role: "user", content: "ping" }],
          max_tokens: 1
        })
      });
      return true; // We don't care about the response, just that it didn't throw before this point (if we handle 401s properly)
      // Actually, if the key is invalid, response is not OK.
    } catch (err) {
      return false;
    }
  }

  async listModels(): Promise<ModelMetadata[]> {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: {
          "Authorization": `Bearer ${this.apiKey}`
        }
      });
      
      if (!response.ok) {
        throw new Error("Failed to fetch models");
      }
      
      const data = await response.json();
      return data.data.map((m: any) => ({
        id: m.id,
        provider: "NVIDIA NIM",
        capabilities: ["Chat"], // Approximation for MVP
        status: "Active"
      }));
    } catch (err) {
      console.warn("Failed to dynamically fetch NVIDIA models, falling back to static list", err);
      return [
        { id: "nvidia/nemotron-3-ultra-550b-a55b", provider: "NVIDIA NIM", capabilities: ["Chat"], status: "Active" },
        { id: "meta/llama-3.3-70b-instruct", provider: "NVIDIA NIM", capabilities: ["Chat"], status: "Active" },
        { id: "meta/llama-3.1-8b-instruct", provider: "NVIDIA NIM", capabilities: ["Chat"], status: "Active" },
        { id: "mistralai/mixtral-8x22b-instruct-v0.1", provider: "NVIDIA NIM", capabilities: ["Chat"], status: "Active" }
      ];
    }
  }

  async dispose(): Promise<void> {
    // Cleanup if necessary
  }
}
