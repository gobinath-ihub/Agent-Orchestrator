import { ProviderManager } from "../llm/provider-manager.js";
import { EXECUTIVE_REGISTRY } from "../orchestration/executive-registry.js";
import { EvidenceValidator, FRAMEWORK_GUARDRAIL_PROMPT } from "../orchestration/framework-guardrails.js";

export interface CEOTask {
  title: string;
  assignedRole: string;
  description: string;
  dependencies: string[];
}

export interface CEODecision {
  understanding: string;
  action: "CREATE_TASKS" | "COMPLETE";
  requiredAgents?: { role: string; reason: string; capabilities: string[] }[];
  tasks?: CEOTask[];
  finalConsolidatedResponse?: string;
}

export class CEOAgent {
  private readonly SYSTEM_PROMPT = `
You are the CEO and Master Orchestrator of an AI C-Suite.
Your responsibility is to analyze the user's goal, determine which executives are required, create specific tasks for them, evaluate their results, and consolidate the final output.

${FRAMEWORK_GUARDRAIL_PROMPT}

AVAILABLE EXECUTIVES:
${EXECUTIVE_REGISTRY.map(reg => `- ${reg.role} (${reg.title}): ${reg.description}`).join("\n")}

ORCHESTRATION RULES:
1. You are the orchestrator. You do not perform the domain work yourself if an executive exists for it.
2. If this is your first decision (no results yet), analyze the goal, select the required agents, and create tasks for them. Set action to "CREATE_TASKS".
3. If tasks have been executed and results are provided, evaluate them. If the goal is met, consolidate the results into a comprehensive final response and set action to "COMPLETE".
4. If the results are insufficient or raise new issues, you may create new tasks (action = "CREATE_TASKS") and re-assign them.

You MUST respond ONLY with a valid JSON object matching this schema (do NOT use markdown fences, just pure JSON):
{
  "understanding": "Brief explanation of your understanding of the current state and what needs to be done.",
  "action": "CREATE_TASKS" or "COMPLETE",
  "requiredAgents": [
    { "role": "CTO", "reason": "Needs technical architecture", "capabilities": ["technical_analysis"] }
  ],
  "tasks": [
    {
      "title": "Analyze Tech Stack",
      "assignedRole": "CTO",
      "description": "Analyze the required tech stack and provide constraints.",
      "dependencies": []
    }
  ],
  "finalConsolidatedResponse": "Filled ONLY when action is COMPLETE. This must be the final markdown report answering the user's goal based on executive results."
}
`;

  async decide(inputContext: string, executionContext: any[]): Promise<CEODecision> {
    const userPrompt = `
Input Context (Project, Mission, Goal):
${inputContext}

Current Execution Context (Previous Tasks & Results):
${JSON.stringify(executionContext, null, 2)}

What is your next orchestration decision?
`;

    const rawOutput = await ProviderManager.getInstance().generate(this.SYSTEM_PROMPT, userPrompt);
    
    const validation = EvidenceValidator.validate(rawOutput, null, inputContext);
    if (validation.warnings.length > 0) {
      console.warn("CEO Agent Validation Warnings:", validation.warnings);
    }

    try {
      const startIndex = rawOutput.indexOf('{');
      const endIndex = rawOutput.lastIndexOf('}');
      if (startIndex === -1 || endIndex === -1) {
        throw new Error("No JSON object found in response.");
      }
      const jsonString = rawOutput.substring(startIndex, endIndex + 1);
      return JSON.parse(jsonString) as CEODecision;
    } catch (err) {
      console.error("Failed to parse CEO output as JSON:", err);
      throw new Error("CEO produced invalid structured output.");
    }
  }
}
