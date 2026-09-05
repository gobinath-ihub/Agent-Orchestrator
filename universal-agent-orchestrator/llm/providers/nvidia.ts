import { LLMPlanOutput, LLMProvider } from "./interface";
import { CSUITE_REGISTRY } from "../../registry/agents/csuite";
import { randomUUID } from "crypto";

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

    const model = process.env.NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";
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
STEP 4: Generate specialist roles only from those required capabilities.
STEP 5: Validate: Is this agent required to solve the user's actual problem, and is its responsibility distinct from CEO orchestration? If NO, do not create it.

You must NOT rely on fixed domain-to-role mappings. You must NOT assume that standard
C-Suite executives (e.g., CPO, CTO, CFO, COO, CISO) are the only available agents.
Instead, you must dynamically generate the EXACT specialized roles needed based on the
actual problem.

For EVERY generated specialist agent (limit to MAXIMUM of 4 agents), you must provide:
- A specific, clear \`name\`
- A clear \`role\` title
- A \`description\` (CONCISE, max 2 sentences)
- A list of their specific \`capabilities\`
- Their specific \`responsibility\` for this orchestration (CONCISE, max 2 sentences)
- A specialized \`systemPrompt\` telling them their role, context, and responsibility (CONCISE, max 3 sentences)
- A \`priority\` (required, essential, or recommended)
- The \`tasks\` (maximum 3 tasks per agent) assigned to them.

Determine dependencies between tasks only where a real sequencing or handoff exists.

Respond with ONLY valid JSON in exactly this shape — no prose outside it:

{
  "analysis": {
    "summary": "<1 short sentence summary>",
    "objective": "<What the CEO is trying to achieve>",
    "requiredCapabilities": ["<skill1>", "<skill2>"]
  },
  "dynamicAgents": [
    {
      "name": "<e.g. Business Requirements Analyst>",
      "role": "<e.g. Business Analyst>",
      "description": "<short description of why they exist>",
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

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000); // 180s timeout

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
            messages: [{ role: "user", content: prompt }],
            temperature: 0.2,
            top_p: 0.7,
            max_tokens: 4096,
            stream: false,
            response_format: { type: "json_object" }
          }),
          signal: controller.signal
        });
        
        if (response.ok || (response.status !== 503 && response.status !== 429)) {
          break; // success or non-retriable error
        }
        
        console.warn(`[NVIDIA API] Received ${response.status}. Retrying (${attempt + 1}/${maxRetries})...`);
      } catch (e: any) {
        if (e.name === 'AbortError') {
          throw new Error("NVIDIA LLM API timed out after 180 seconds.");
        }
        throw e;
      }
      

      
      attempt++;
      if (attempt < maxRetries) {
        await new Promise(res => setTimeout(res, 2000 * attempt)); // simple exponential backoff
      }
    }
    clearTimeout(timeoutId);

    if (!response || !response.ok) {
      if (response && response.status === 410) {
        throw new Error("The configured NVIDIA model is unavailable. Please verify the configured model.");
      }
      const errorText = response ? await response.text() : "No response";
      throw new Error(`NVIDIA API Error: ${response?.status} ${response?.statusText || ""} - ${errorText}`);
    }



    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    try {
      const startIndex = content.indexOf('{');
      const endIndex = content.lastIndexOf('}');
      if (startIndex === -1 || endIndex === -1) {
        throw new Error("No JSON object found in response");
      }
      const jsonStr = content.substring(startIndex, endIndex + 1);
      const parsed = JSON.parse(jsonStr) as LLMPlanOutput;
      
      // Validate structure
      if (!parsed.analysis || !parsed.dynamicAgents || !Array.isArray(parsed.dynamicAgents)) {
        throw new Error("Invalid schema: missing dynamicAgents array");
      }

      parsed.dynamicAgents.forEach(agent => {
        if (agent.tasks && Array.isArray(agent.tasks)) {
          agent.tasks.forEach(t => {
            if (!(t as any).id) (t as any).id = randomUUID();
            if (!t.dependencies) t.dependencies = [];
          });
        }
      });


      return parsed;
    } catch (e: any) {
      console.error("Failed to parse NVIDIA LLM output", e, content);
      throw new Error(`Failed to parse LLM output: ${e.message}`);
    }
  }

  async generateResponse(systemPrompt: string, userMessage: string, apiKeyOverride?: string): Promise<string> {
    const apiKey = apiKeyOverride || process.env.NVIDIA_API_KEY;
    if (!apiKey) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the agent settings or environment variables.");
    }
    const baseUrl = process.env.NVIDIA_BASE_URL || "https://integrate.api.nvidia.com/v1";

    const model = process.env.NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b";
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
