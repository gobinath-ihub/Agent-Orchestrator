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

    const model = process.env.NVIDIA_MODEL || "meta/llama-3.1-405b-instruct";
    const csuiteContext = CSUITE_REGISTRY.map(c => `- ${c.role} (${c.name}): ${c.description} [Capabilities: ${c.capabilities.join(', ')}]`).join('\n');
    
    const prompt = `
You are the CEO of an AI-driven enterprise.
Your job is to break down the following goal into a DAG of tasks and dynamically select a C-Suite of specialized executives to execute it.

Context:
Project: ${projectContext}
Mission: ${missionContext}
Goal: ${goalDescription}

Available C-Suite Executives:
${csuiteContext}

INSTRUCTIONS:
1. You MUST analyze all three inputs together (Project, Mission, Goal).
2. You MUST evaluate EVERY single executive provided in the "Available C-Suite Executives" list. Classify each as REQUIRED, ESSENTIAL, RECOMMENDED, or NOT_REQUIRED based on their relevance to the problem statement.
3. You MUST ONLY select executives classified as REQUIRED, ESSENTIAL, or RECOMMENDED into the "selectedAgents" array. DO NOT invent new roles, titles, or agents.
4. For each selected executive, assign the specific tasks they need to accomplish.
5. Tasks can have cross-agent dependencies (using task IDs). E.g. A task assigned to the CPO might depend on a task assigned to the CTO.

Respond ONLY with a valid JSON object adhering to this schema:
{
  "analysis": "Brief analysis of the objective and orchestration logic.",
  "requiredExpertise": ["product", "technology"],
  "agentRecommendations": [
    {
      "agentRole": "CTO",
      "classification": "ESSENTIAL",
      "reason": "Why this executive is materially needed or excluded"
    }
  ],
  "selectedAgents": [
    "CTO"
  ],
  "tasks": [
    {
      "id": "unique-task-id-1",
      "title": "Task title",
      "description": "Task description",
      "assignedAgent": "CTO",
      "requiredCapabilities": ["capability1"],
      "dependencies": [],
      "priority": "high",
      "expectedOutput": "A clear expected output description"
    }
  ]
}

DO NOT include markdown formatting like \`\`\`json. Return ONLY the raw JSON string.`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout

    let response;
    try {
      response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: model,
          messages: [{ role: "user", content: prompt }],
          max_tokens: 2048,
          temperature: 0.2
        }),
        signal: controller.signal
      });
    } catch (e: any) {
      if (e.name === 'AbortError') {
        throw new Error("NVIDIA LLM API timed out after 60 seconds.");
      }
      throw e;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`NVIDIA API Error: ${response.status} ${response.statusText} - ${errorText}`);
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
}
