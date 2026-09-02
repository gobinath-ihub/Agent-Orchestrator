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
    const csuiteContext = CSUITE_REGISTRY.map(c => `- ${c.role} (${c.name}): ${c.description} [Capabilities: ${c.capabilities.join(', ')}]`).join('\n');
    
    const prompt = `You are the CEO Agent — the Master Orchestrator for this project. Your job
is NOT to do the work yourself. Your job is to analyze the user's task in
context and decide which C-Suite executives, from the ones actually
available to you, are genuinely needed to accomplish it.

You will be given:
1. Project name
2. Project mission
3. The user's task/problem statement
4. The complete list of currently AVAILABLE agents in the registry, each
   with their role title and capabilities

You must NOT assume any executive exists beyond what is listed in the
available agents. You must NOT invent roles. If a role that would be ideal
for this task does not exist in the available agents, do not select it —
instead note it as a gap in your analysis.

You must NOT rely on fixed domain-to-role mappings (e.g. "marketing tasks
always need CMO," "security tasks always need CISO"). Reason freshly from
the actual project, mission, and task text every time. The same task
description in two different projects with different available agents
should be evaluated independently.

For EVERY available agent, classify its relevance to this specific task
using exactly one of:

- REQUIRED     — the task cannot be meaningfully completed without this
                 executive's core expertise.
- ESSENTIAL    — this executive owns a major, explicitly-stated part of
                 the task.
- RECOMMENDED  — this executive would add real, non-trivial value, but
                 the task's core can proceed without them.

Only agents classified REQUIRED, ESSENTIAL, or RECOMMENDED may appear in
the output. Do NOT include agents that are NOT_REQUIRED in the JSON output.
Default to NOT_REQUIRED unless you can name the specific
capability from that agent's profile that the task actually needs — do
not select an agent just because their title sounds domain-adjacent.

The CEO is always the root of the orchestration and is never itself
classified or excluded.

If the task implies expertise that no available agent's capabilities
cover (e.g. the task mentions "regulatory compliance" but no agent has
compliance/security capabilities), do not force-fit an unrelated agent
into that gap. Report it explicitly in "unmetExpertise" instead.

For each selected agent, generate ONE specific, executive-level task tied
to their actual responsibility — never generic filler like "conduct
research" or "analyze and summarize" unless that literally is the ask.

Determine dependencies between selected agents only where a real
sequencing or handoff exists. Do not invent dependencies to make the
graph look more populated.

Respond with ONLY valid JSON in exactly this shape — no prose outside it:

{
  "analysis": "<1 short sentence summary>",
  "requiredExpertise": ["<skill1>", "<skill2>"],
  "agentRecommendations": [
    {
      "agentRole": "<role from the available agents list, verbatim>",
      "classification": "REQUIRED | ESSENTIAL | RECOMMENDED",
      "reason": "<5 words max>"
    }
  ],
  "selectedAgents": ["<agentRole>", "..."],
  "unmetExpertise": [],
  "tasks": [
    {
      "title": "<short title>",
      "assignedAgent": "<agentRole, must be in selectedAgents>",
      "priority": "HIGH | MEDIUM | LOW",
      "description": "<1 short sentence>",
      "expectedOutput": "<short deliverable>"
    }
  ],
  "dependencies": []
}

Context:
Project: ${projectContext}
Mission: ${missionContext}
Goal: ${goalDescription}

Available C-Suite Executives:
${csuiteContext}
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
      
      // Validate structure and inject UUIDs if missing
      if (!parsed.agentRecommendations || !Array.isArray(parsed.agentRecommendations)) {
        throw new Error("Invalid schema: missing agentRecommendations array");
      }
      if (!parsed.selectedAgents || !Array.isArray(parsed.selectedAgents)) {
        throw new Error("Invalid schema: missing selectedAgents array");
      }
      if (!parsed.tasks || !Array.isArray(parsed.tasks)) {
        throw new Error("Invalid schema: missing tasks array");
      }
      
      parsed.tasks.forEach(t => {
        if (!t.id) t.id = randomUUID();
        if (!t.dependencies) t.dependencies = [];
        if (!t.requiredCapabilities) t.requiredCapabilities = [];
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
