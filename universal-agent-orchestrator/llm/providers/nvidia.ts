import { LLMPlanOutput, LLMSubPlanOutput, LLMProvider, LLMRequestOptions } from "./interface";
import { randomUUID } from "crypto";
import { OrchestrationError } from "../../core/orchestrator/errors";
import { tokenTracker } from "../../core/tokens";

const FALLBACK_MODELS = [
  "nvidia/nemotron-3.5-super-vl-120b-a12b",
  "nvidia/nemotron-3.5-lightning-30b-a3b",
  "meta/llama-3.2-11b-vision-instruct"
];

function getModelPool(): string[] {
  const envModel = process.env.NVIDIA_MODEL?.trim();
  const pool = [
    envModel,
    ...FALLBACK_MODELS
  ].filter(Boolean) as string[];
  return [...new Set(pool)];
}

function extractJsonFromResponse(data: any): any {
  const choice = data?.choices?.[0]?.message;
  let raw = choice?.content || "";
  if ((!raw || !raw.includes('{')) && choice?.reasoning_content && choice.reasoning_content.includes('{')) {
    raw = choice.reasoning_content;
  }
  const clean = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
  const startIndex = clean.indexOf('{');
  const endIndex = clean.lastIndexOf('}');
  if (startIndex === -1 || endIndex === -1) {
    throw new Error("No valid JSON object found in response");
  }
  return JSON.parse(clean.substring(startIndex, endIndex + 1));
}

export class NVIDIAProvider implements LLMProvider {
  name = "nvidia";

  isConfigured(): boolean {
    return !!process.env.NVIDIA_API_KEY;
  }

  async analyzeGoal(prompt: string, apiKeyOverride?: string, options?: LLMRequestOptions): Promise<LLMPlanOutput> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";
    const modelsPool = getModelPool();

    let lastError: any = null;

    for (const model of modelsPool) {
      const controller = new AbortController();
      const reqTimeout = setTimeout(() => controller.abort(), 600000);

      try {
        console.log(`[LLM] Provider: NVIDIA | Initiating request to ${model}`);
        const response = await fetch(`${baseUrl}/chat/completions`, {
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
            max_tokens: 8192,
            stream: false,
            response_format: { type: "json_object" }
          }),
          signal: controller.signal
        });

        clearTimeout(reqTimeout);

        if (!response.ok) {
          const status = response.status;
          const errText = await response.text();
          console.warn(`[LLM] Model '${model}' returned HTTP ${status}: ${errText.substring(0, 100)}. Checking failover...`);

          // If model not found (404), deprecated (410), or server error (502, 503, 504), failover to next model
          if ([404, 410, 502, 503, 504].includes(status) && model !== modelsPool[modelsPool.length - 1]) {
            console.warn(`[LLM] Failing over from '${model}' to next available model in pool...`);
            continue;
          }

          if (status === 401 || status === 403) {
            throw new OrchestrationError("The AI service configuration is invalid. Check API keys.", "LLM_AUTHENTICATION_ERROR", false);
          }
          if (status === 429) {
            throw new OrchestrationError("Too many AI requests were made. Please wait and try again.", "LLM_RATE_LIMITED", true);
          }
          throw new OrchestrationError(`AI Service rejected request: ${status} - ${errText}`, "ORCHESTRATION_FAILED", false);
        }

        const data = await response.json();

        // Record real token usage directly from API response
        if (data?.usage) {
          await tokenTracker.recordTokenUsage({
            projectId: options?.projectId,
            goalId: options?.goalId,
            agentId: options?.agentId,
            provider: "nvidia",
            model: model,
            operation: options?.operation || "CEO_GOAL_ANALYSIS",
            promptTokens: data.usage.prompt_tokens || 0,
            completionTokens: data.usage.completion_tokens || 0,
            totalTokens: data.usage.total_tokens || ((data.usage.prompt_tokens || 0) + (data.usage.completion_tokens || 0))
          });
        }

        const parsed = extractJsonFromResponse(data) as LLMPlanOutput;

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
        lastError = e;
        if (e instanceof OrchestrationError && !e.retryable && e.code === "LLM_AUTHENTICATION_ERROR") {
          throw e;
        }
        console.warn(`[LLM] Attempt with model '${model}' failed: ${e.message}`);
        // If there are more models in pool, try next
        if (model !== modelsPool[modelsPool.length - 1]) {
          console.warn(`[LLM] Attempting fallback model...`);
          continue;
        }
      }
    }

    if (lastError instanceof OrchestrationError) throw lastError;
    throw new OrchestrationError(lastError?.message || "Failed to execute AI request with configured models.", "ORCHESTRATION_FAILED", true);
  }

  async analyzeSubTasks(prompt: string, apiKeyOverride?: string, options?: LLMRequestOptions): Promise<LLMSubPlanOutput> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";
    const modelsPool = getModelPool();

    let lastError: any = null;

    for (const model of modelsPool) {
      const controller = new AbortController();
      const reqTimeout = setTimeout(() => controller.abort(), 600000);

      try {
        console.log(`[LLM] Provider: NVIDIA | Initiating SubTask request to ${model}`);
        const response = await fetch(`${baseUrl}/chat/completions`, {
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
            max_tokens: 8192,
            stream: false,
            response_format: { type: "json_object" }
          }),
          signal: controller.signal
        });

        clearTimeout(reqTimeout);

        if (!response.ok) {
          const status = response.status;
          const errText = await response.text();
          console.warn(`[LLM] SubTask model '${model}' returned HTTP ${status}: ${errText.substring(0, 100)}. Checking failover...`);

          if ([404, 410, 502, 503, 504].includes(status) && model !== modelsPool[modelsPool.length - 1]) {
            console.warn(`[LLM] Failing over from '${model}' to next model in pool...`);
            continue;
          }

          if (status === 401 || status === 403) {
            throw new OrchestrationError("The AI service configuration is invalid. Check API keys.", "LLM_AUTHENTICATION_ERROR", false);
          }
          if (status === 429) {
            throw new OrchestrationError("Too many AI requests were made. Please wait and try again.", "LLM_RATE_LIMITED", true);
          }
          throw new OrchestrationError(`AI Service rejected request: ${status} - ${errText}`, "ORCHESTRATION_FAILED", false);
        }

        const data = await response.json();

        // Record real token usage directly from API response
        if (data?.usage) {
          await tokenTracker.recordTokenUsage({
            projectId: options?.projectId,
            goalId: options?.goalId,
            agentId: options?.agentId,
            provider: "nvidia",
            model: model,
            operation: options?.operation || "CSUITE_SUBTASK_PLANNING",
            promptTokens: data.usage.prompt_tokens || 0,
            completionTokens: data.usage.completion_tokens || 0,
            totalTokens: data.usage.total_tokens || ((data.usage.prompt_tokens || 0) + (data.usage.completion_tokens || 0))
          });
        }

        const parsed = extractJsonFromResponse(data) as LLMSubPlanOutput;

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
        clearTimeout(reqTimeout);
        lastError = e;
        if (e instanceof OrchestrationError && !e.retryable && e.code === "LLM_AUTHENTICATION_ERROR") {
          throw e;
        }
        console.warn(`[LLM] SubTask attempt with model '${model}' failed: ${e.message}`);
        if (model !== modelsPool[modelsPool.length - 1]) {
          console.warn(`[LLM] Attempting fallback model...`);
          continue;
        }
      }
    }

    if (lastError instanceof OrchestrationError) throw lastError;
    throw new OrchestrationError(lastError?.message || "Failed to execute subtask AI request with configured models.", "ORCHESTRATION_FAILED", true);
  }

  async generateResponse(systemPrompt: string, userMessage: string, apiKeyOverride?: string, options?: LLMRequestOptions): Promise<string> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";
    const modelsPool = getModelPool();

    for (const model of modelsPool) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000);

      try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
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
            max_tokens: 2048,
            stream: false
          }),
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          const status = response.status;
          if ([404, 410, 502, 503, 504].includes(status) && model !== modelsPool[modelsPool.length - 1]) {
            console.warn(`[NVIDIA API] Model '${model}' failed (${status}). Trying next fallback model...`);
            continue;
          }
          const errorText = await response.text();
          throw new Error(`NVIDIA API Error: ${response.status} ${errorText}`);
        }

        const data = await response.json();

        // Record real token usage directly from API response
        if (data?.usage) {
          await tokenTracker.recordTokenUsage({
            projectId: options?.projectId,
            taskId: options?.taskId,
            agentId: options?.agentId,
            provider: "nvidia",
            model: model,
            operation: options?.operation || "AGENT_CHAT",
            promptTokens: data.usage.prompt_tokens || 0,
            completionTokens: data.usage.completion_tokens || 0,
            totalTokens: data.usage.total_tokens || ((data.usage.prompt_tokens || 0) + (data.usage.completion_tokens || 0))
          });
        }

        return data.choices?.[0]?.message?.content || "";
      } catch (e: any) {
        clearTimeout(timeoutId);
        if (model !== modelsPool[modelsPool.length - 1]) {
          continue;
        }
        throw e;
      }
    }

    throw new Error("NVIDIA API failed completely after checking all candidate models.");
  }
}
