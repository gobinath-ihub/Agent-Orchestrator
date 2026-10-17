import { LLMPlanOutput, LLMSubPlanOutput, LLMProvider } from "./interface";
import { randomUUID } from "crypto";
import { OrchestrationError } from "../../core/orchestrator/errors";

let cbFailures = 0;
let cbOpenedAt: number | null = null;
const CB_THRESHOLD = 5;
const CB_TIMEOUT_MS = 60000;

export class NVIDIAProvider implements LLMProvider {
  name = "nvidia";

  isConfigured(): boolean {
    return !!process.env.NVIDIA_API_KEY;
  }

  async analyzeGoal(prompt: string, apiKeyOverride?: string): Promise<LLMPlanOutput> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

    const primaryModel = process.env.NVIDIA_MODEL || "meta/llama-3.2-11b-vision-instruct";
    const fallbackModel = "meta/llama-3.2-11b-vision-instruct";
    const modelsToTry = primaryModel === fallbackModel ? [primaryModel] : [primaryModel, fallbackModel];

    const REQUEST_TIMEOUT_MS = 600000; // 10 minutes per single request for massive models

    let response: any;
    for (let i = 0; i < modelsToTry.length; i++) {
      const currentModel = modelsToTry[i];
      const controller = new AbortController();
      const reqTimeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        console.log(`[LLM] Provider: NVIDIA | Initiating request to ${currentModel}`);
        response = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: currentModel,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.2,
            top_p: 0.7,
            max_tokens: 4096,
            stream: false,
            response_format: { type: "json_object" }
          }),
          signal: controller.signal
        });

        clearTimeout(reqTimeout);

        if (response.ok) {
          break; // Succeeded!
        }

        const status = response.status;
        console.warn(`[LLM] Model ${currentModel} failed with status ${status}`);

        // If this is not the last model and error is retryable/overloaded, try next model
        if (i < modelsToTry.length - 1 && [404, 408, 429, 500, 502, 503, 504].includes(status)) {
          console.warn(`[LLM] Attempting fallback model ${modelsToTry[i + 1]}...`);
          continue;
        }

        // Non-retryable errors
        if ([400, 401, 403, 404, 422].includes(status)) {
          if (status === 401 || status === 403) {
            throw new OrchestrationError("The AI service configuration is invalid. Check API keys.", "LLM_AUTHENTICATION_ERROR", false);
          }
          const errText = await response.text();
          throw new OrchestrationError(`AI Service rejected request: ${status} - ${errText}`, "ORCHESTRATION_FAILED", false);
        }

        if (status === 429) {
          throw new OrchestrationError("Too many AI requests were made. Please wait and try again.", "LLM_RATE_LIMITED", true);
        }
        throw new OrchestrationError("The AI service is temporarily unavailable. Please try again.", "LLM_PROVIDER_UNAVAILABLE", true);
      } catch (e: any) {
        clearTimeout(reqTimeout);
        if (i < modelsToTry.length - 1) {
          console.warn(`[LLM] Model ${currentModel} exception: ${e.message}. Attempting fallback...`);
          continue;
        }
        if (e instanceof OrchestrationError) throw e;
        if (e.name === 'AbortError') {
          throw new OrchestrationError("The AI request timed out.", "LLM_TIMEOUT", true);
        }
        throw new OrchestrationError("Network error contacting AI service.", "LLM_PROVIDER_UNAVAILABLE", true);
      }
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    try {
      const startIndex = content.indexOf('{');
      const endIndex = content.lastIndexOf('}');
      if (startIndex === -1 || endIndex === -1) {
        throw new OrchestrationError("The AI service returned an unparseable response.", "LLM_INVALID_RESPONSE", true);
      }
      const jsonStr = content.substring(startIndex, endIndex + 1);
      const parsed = JSON.parse(jsonStr) as LLMPlanOutput;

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
      if (e instanceof OrchestrationError) throw e;
      console.error("Failed to parse NVIDIA LLM output", e, content);
      throw new OrchestrationError("The AI service returned malformed data.", "LLM_INVALID_RESPONSE", true);
    }
  }

  async analyzeSubTasks(prompt: string, apiKeyOverride?: string): Promise<LLMSubPlanOutput> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

    const model = process.env.NVIDIA_MODEL || "nvidia/llama-3.1-nemotron-70b-instruct";
    if (!model.trim()) {
      throw new Error("NVIDIA_MODEL configuration is empty. Please specify a valid model.");
    }

    const REQUEST_TIMEOUT_MS = 600000; 

    const controller = new AbortController();
    const reqTimeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response;
    try {
      console.log(`[LLM] Provider: NVIDIA | Initiating SubTask request to ${model}`);
      response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
          top_p: 0.7,
          max_tokens: 4096,
          stream: false,
          response_format: { type: "json_object" }
        }),
        signal: controller.signal
      });

      clearTimeout(reqTimeout);

      if (!response.ok) {
        const status = response.status;
        if ([400, 401, 403, 404, 422].includes(status)) {
          if (status === 401 || status === 403) {
            throw new OrchestrationError("The AI service configuration is invalid. Check API keys.", "LLM_AUTHENTICATION_ERROR", false);
          }
          const errText = await response.text();
          throw new OrchestrationError(`AI Service rejected request: ${status} - ${errText}`, "ORCHESTRATION_FAILED", false);
        }
        if (status === 429) {
          throw new OrchestrationError("Too many AI requests were made. Please wait and try again.", "LLM_RATE_LIMITED", true);
        }
        throw new OrchestrationError("The AI service is temporarily unavailable. Please try again.", "LLM_PROVIDER_UNAVAILABLE", true);
      }
    } catch (e: any) {
      clearTimeout(reqTimeout);
      if (e instanceof OrchestrationError) throw e;
      if (e.name === 'AbortError') {
        throw new OrchestrationError("The AI request timed out.", "LLM_TIMEOUT", true);
      }
      throw new OrchestrationError("Network error contacting AI service.", "LLM_PROVIDER_UNAVAILABLE", true);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    try {
      const startIndex = content.indexOf('{');
      const endIndex = content.lastIndexOf('}');
      if (startIndex === -1 || endIndex === -1) {
        throw new OrchestrationError("The AI service returned an unparseable response.", "LLM_INVALID_RESPONSE", true);
      }
      const jsonStr = content.substring(startIndex, endIndex + 1);
      const parsed = JSON.parse(jsonStr) as LLMSubPlanOutput;

      if (!parsed.analysis || !parsed.dynamicAgents || !Array.isArray(parsed.dynamicAgents)) {
        throw new OrchestrationError("The AI service returned an incomplete workforce plan.", "LLM_INVALID_RESPONSE", true);
      }

      parsed.dynamicAgents.forEach(agent => {
        if (!agent.tasks || !Array.isArray(agent.tasks)) {
          agent.tasks = [];
        }
        agent.tasks.forEach(t => {
          if (!(t as any).id) (t as any).id = randomUUID();
          if (!t.dependencies) t.dependencies = [];
        });
      });

      return parsed;
    } catch (e: any) {
      if (e instanceof OrchestrationError) throw e;
      console.error("Failed to parse NVIDIA LLM output", e, content);
      throw new OrchestrationError("The AI service returned malformed data.", "LLM_INVALID_RESPONSE", true);
    }
  }

  async generateResponse(systemPrompt: string, userMessage: string, apiKeyOverride?: string): Promise<string> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

    const model = process.env.NVIDIA_MODEL || "nvidia/llama-3.1-nemotron-70b-instruct";
    if (!model.trim()) {
      throw new Error("NVIDIA_MODEL configuration is empty. Please specify a valid model.");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000);

    let response;
    let attempt = 0;
    const maxRetries = 3;

    while (attempt < maxRetries) {
      try {
        response = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userMessage }
            ],
            temperature: 0.7,
            top_p: 0.9,
            max_tokens: 1024,
            stream: false
          }),
          signal: controller.signal
        });

        if (response.ok || (response.status !== 503 && response.status !== 429)) {
          break; // success or non-retriable error
        }
        console.warn(`[NVIDIA API] Received ${response.status}. Retrying chat (${attempt + 1}/${maxRetries})...`);
      } catch (e: any) {
        if (e.name === 'AbortError') {
          throw new Error("NVIDIA LLM API timed out after 60 seconds.");
        }
        throw e;
      }
      attempt++;
      if (attempt < maxRetries) {
        await new Promise(res => setTimeout(res, 2000 * attempt));
      }
    }
    clearTimeout(timeoutId);

    if (!response) {
      throw new Error("NVIDIA API failed completely after retries.");
    }

    if (!response.ok) {
      if (response.status === 410) {
        throw new Error("The configured NVIDIA model is unavailable. Please verify the configured model.");
      }
      const errorText = await response.text();
      throw new Error(`NVIDIA API Error: ${response.status} ${errorText}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || "";
  }
}
