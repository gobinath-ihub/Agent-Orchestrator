import { LLMPlanOutput, LLMProvider, LLMRequestOptions } from "./interface";
import { OrchestrationError } from "../../core/orchestrator/errors";
import { randomUUID } from "crypto";
import { tokenTracker } from "../../core/tokens";

export class GeminiProvider implements LLMProvider {
  name = "gemini";

  isConfigured(): boolean {
    return !!process.env.GEMINI_API_KEY;
  }

  async analyzeGoal(prompt: string, apiKeyOverride?: string, options?: LLMRequestOptions): Promise<LLMPlanOutput> {
    const apiKey = apiKeyOverride || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta";
    const model = "gemini-1.5-flash";

    const REQUEST_TIMEOUT_MS = 180000; // 3 minutes per single request
    
    const controller = new AbortController();
    const reqTimeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response;
    try {
      console.log(`[LLM] Provider: Gemini | Initiating request to ${model}`);
      response = await fetch(`${baseUrl}/models/${model}:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            topP: 0.7,
            maxOutputTokens: 4096,
            responseMimeType: "application/json"
          }
        }),
        signal: controller.signal
      });
      
      clearTimeout(reqTimeout);
      
      if (!response.ok) {
        const status = response.status;
        
        // Non-retryable errors
        if ([400, 401, 403, 404].includes(status)) {
           if (status === 401 || status === 403) {
             throw new OrchestrationError("The AI service configuration is invalid. Check API keys.", "LLM_AUTHENTICATION_ERROR", false);
           }
           const errText = await response.text();
           throw new OrchestrationError(`AI Service rejected request: ${status} - ${errText}`, "ORCHESTRATION_FAILED", false);
        }
        
        // Retryable errors: 408, 429, 500, 502, 503, 504
        if (status === 429) {
          throw new OrchestrationError("Too many AI requests were made. Please wait and try again.", "LLM_RATE_LIMITED", true);
        }
        
        if ([408, 500, 502, 503, 504].includes(status)) {
          throw new OrchestrationError("The AI service is temporarily unavailable.", "LLM_PROVIDER_UNAVAILABLE", true);
        }
        
        throw new OrchestrationError(`Unexpected AI service error: ${status}`, "INTERNAL_SERVER_ERROR", true);
      }
      
      const data = await response.json();

      // Record real token usage directly from Gemini usageMetadata
      if (data?.usageMetadata) {
        await tokenTracker.recordTokenUsage({
          projectId: options?.projectId,
          goalId: options?.goalId,
          agentId: options?.agentId,
          provider: "gemini",
          model: model,
          operation: options?.operation || "CEO_GOAL_ANALYSIS",
          promptTokens: data.usageMetadata.promptTokenCount || 0,
          completionTokens: data.usageMetadata.candidatesTokenCount || 0,
          totalTokens: data.usageMetadata.totalTokenCount || ((data.usageMetadata.promptTokenCount || 0) + (data.usageMetadata.candidatesTokenCount || 0))
        });
      }

      const content = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
      
      if (!content) {
        throw new OrchestrationError("The AI service returned an empty plan.", "LLM_INVALID_RESPONSE", true);
      }

      let parsed: LLMPlanOutput;
      try {
        const startIndex = content.indexOf('{');
        const endIndex = content.lastIndexOf('}');
        if (startIndex === -1 || endIndex === -1) {
          throw new OrchestrationError("The AI service returned an unparseable response.", "LLM_INVALID_RESPONSE", true);
        }
        const jsonStr = content.substring(startIndex, endIndex + 1);
        parsed = JSON.parse(jsonStr) as LLMPlanOutput;
      } catch (e) {
        throw new OrchestrationError("The AI service returned malformed data.", "LLM_INVALID_RESPONSE", true);
      }
      
      // Validate structure (using the updated schema properties)
      if (!parsed.analysis || !parsed.cSuiteLeaders || !Array.isArray(parsed.cSuiteLeaders)) {
        throw new OrchestrationError("The AI service returned an incomplete workforce plan.", "LLM_INVALID_RESPONSE", true);
      }

      parsed.cSuiteLeaders.forEach(leader => {
        if (!leader.tasks || !Array.isArray(leader.tasks)) {
          leader.tasks = [];
        }
        leader.tasks.forEach(t => {
          if (!(t as any).id) (t as any).id = randomUUID();
          if (!t.dependencies) t.dependencies = [];
        });
      });

      return parsed;

    } catch (e: any) {
      clearTimeout(reqTimeout);
      if (e.name === "AbortError") {
        throw new OrchestrationError("The AI request timed out.", "LLM_TIMEOUT", true);
      }
      if (e instanceof OrchestrationError) throw e;
      console.error("Failed to parse Gemini LLM output", e);
      throw new OrchestrationError("The AI service returned malformed data.", "LLM_INVALID_RESPONSE", true);
    }
  }

  async generateResponse(systemPrompt: string, userMessage: string, apiKeyOverride?: string, options?: LLMRequestOptions): Promise<string> {
    const apiKey = apiKeyOverride || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is missing.");
    }
    const baseUrl = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com/v1beta";
    const model = "gemini-1.5-flash";

    const REQUEST_TIMEOUT_MS = 180000;
    const controller = new AbortController();
    const reqTimeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      console.log(`[LLM] Provider: Gemini | Initiating generateResponse to ${model}`);
      const response = await fetch(`${baseUrl}/models/${model}:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ parts: [{ text: userMessage }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 8192
          }
        }),
        signal: controller.signal
      });
      
      clearTimeout(reqTimeout);
      
      if (!response.ok) {
        const errText = await response.text();
        throw new OrchestrationError(`AI Service rejected request: ${response.status} - ${errText}`, "ORCHESTRATION_FAILED", false);
      }

      const data = await response.json();

      // Record real token usage directly from Gemini usageMetadata
      if (data?.usageMetadata) {
        await tokenTracker.recordTokenUsage({
          projectId: options?.projectId,
          taskId: options?.taskId,
          agentId: options?.agentId,
          provider: "gemini",
          model: model,
          operation: options?.operation || "AGENT_CHAT",
          promptTokens: data.usageMetadata.promptTokenCount || 0,
          completionTokens: data.usageMetadata.candidatesTokenCount || 0,
          totalTokens: data.usageMetadata.totalTokenCount || ((data.usageMetadata.promptTokenCount || 0) + (data.usageMetadata.candidatesTokenCount || 0))
        });
      }

      if (data && data.candidates && data.candidates[0].content && data.candidates[0].content.parts) {
        return data.candidates[0].content.parts.map((p: any) => p.text).join("");
      }
      
      throw new OrchestrationError("The AI service returned an unexpected response structure.", "LLM_INVALID_RESPONSE", true);
    } catch (e: any) {
      if (e.name === "AbortError") {
        throw new OrchestrationError("The AI request timed out.", "LLM_TIMEOUT", true);
      }
      throw e;
    }
  }
}
