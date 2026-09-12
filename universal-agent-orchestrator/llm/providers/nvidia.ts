import { LLMPlanOutput, LLMProvider } from "./interface";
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

  async analyzeGoal(projectContext: string, missionContext: string, goalDescription: string, apiKeyOverride?: string): Promise<LLMPlanOutput> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

    const model = process.env.NVIDIA_MODEL || "meta/llama-3.1-70b-instruct";
    if (!model.trim()) {
      throw new Error("NVIDIA_MODEL configuration is empty. Please specify a valid model.");
    }
    const prompt = `You are the CEO Agent — the Master Orchestrator for this project.
Your job is NOT to do the work yourself. Your job is to analyze the user's task
in context and dynamically determine the specialized workforce required to accomplish it.

You will be given:
1. Project name
2. Project mission
3. The user's task/problem statement

IMPORTANT DISTINCTION:
Before generating agents, you must distinguish between:
A. USER'S ACTUAL OBJECTIVE (WHAT to solve)
B. PLATFORM ORCHESTRATION INSTRUCTIONS (HOW to solve it, e.g., "dynamically orchestrate agents").

Only A should determine the specialist workforce.
The CEO itself owns orchestration. Responsibilities like workforce planning, agent generation, agent coordination, and output consolidation belong to YOU (the CEO). 
Never create an agent simply because the user prompt mentions words like "agent", "orchestration", "workflow", or "CEO". Do NOT generate an orchestration-related specialist (e.g. "AI Orchestration Engineer") UNLESS the USER'S ACTUAL PROBLEM explicitly requires designing/engineering an orchestration architecture.

Implement this reasoning sequence:
STEP 1: Identify the primary user objective.
STEP 2: Separate the USER OBJECTIVE from PLATFORM EXECUTION INSTRUCTIONS.
STEP 3: Identify the knowledge and expertise needed to solve the USER OBJECTIVE.
STEP 4: Validate: Is this agent required to solve the user's actual problem? If NO, do not create it.

You must strictly enforce this architecture:
CEO -> Dynamically selected relevant C-Suite leaders -> Tasks.
Do NOT bypass the C-Suite layer. The CEO must dynamically determine whether C-Suite leadership is required based on the user objective, required capabilities, scope, risks, responsibilities, and expected outcome (NOT just domain). When leadership is required, instantiate the relevant C-Suite agent from the standard registry (e.g. CTO, CPO, CISO, CFO, etc.).

For EVERY selected C-Suite leader, you must provide:
- Their standard \`role\` (e.g., CTO, CPO)
- A clear \`name\` (e.g., Chief Technology Officer)
- Your \`reasoning\` for selecting them
- A list of their specific \`capabilities\`
- Their specific \`responsibility\` for this orchestration (CONCISE, max 2 sentences)
- A specialized \`systemPrompt\` telling them their role, context, and responsibility (CONCISE, max 3 sentences)
- A \`priority\` (required, essential, or recommended)
- The \`tasks\` (maximum 3 tasks per leader) assigned to them.

Determine dependencies between tasks only where a real sequencing or handoff exists.

Respond with ONLY problem-specific structured JSON in exactly this shape — no prose outside it:

{
  "analysis": {
    "summary": "<1 short sentence summary>",
    "objective": "<What the CEO is trying to achieve>",
    "requiredCapabilities": ["<skill1>", "<skill2>"]
  },
  "cSuiteLeaders": [
    {
      "role": "CTO",
      "name": "Chief Technology Officer",
      "reasoning": "<why this leader is required for this specific problem>",
      "capabilities": ["<skill>"],
      "responsibility": "<what they own in this orchestration>",
      "systemPrompt": "<You are the [ROLE] created for [PROJECT]... Your responsibility is...>",
      "priority": "required",
      "tasks": [
        {
          "title": "<short title>",
          "description": "<detailed task description>",
          "dependencies": ["<titles of other tasks this depends on>"]
        }
      ]
    }
  ]
}

Context:
Project: ${projectContext}
Mission: ${missionContext}
Goal: ${goalDescription}
`;

    const REQUEST_TIMEOUT_MS = 180000; // 3 minutes per single request
    
    const controller = new AbortController();
    const reqTimeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response;
    try {
      console.log(`[LLM] Provider: NVIDIA | Initiating request to ${model}`);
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
        
        // Non-retryable errors
        if ([400, 401, 403, 404, 422].includes(status)) {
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

  async generateResponse(systemPrompt: string, userMessage: string, apiKeyOverride?: string): Promise<string> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

    const model = process.env.NVIDIA_MODEL || "meta/llama-3.1-70b-instruct";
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
