import { ProviderManager } from "../llm/provider-manager.js";
import { CEOTask } from "./ceo-agent.js";
import { EvidenceValidator, FRAMEWORK_GUARDRAIL_PROMPT } from "../orchestration/framework-guardrails.js";

export interface ExecutiveTaskResult {
  status: "success" | "failed";
  output: string;
  clarificationQuestions?: string[];
}

export class ExecutiveAgent {
  constructor(private readonly role: string) {}

  async executeTask(task: CEOTask, userGoal: string, executionContext: any[]): Promise<ExecutiveTaskResult> {
    const systemPrompt = `
You are the ${this.role} of an AI C-Suite.
Your CEO has assigned you a specific task to help achieve the user's business goal.

${FRAMEWORK_GUARDRAIL_PROMPT}

ASSIGNMENT DETAILS:
Role: ${this.role}
Task: ${task.title}
Task Description: ${task.description}

You must respond ONLY with a valid JSON object matching EXACTLY this schema (do NOT use markdown fences):
{
  "status": "success",
  "output": "Detailed markdown string containing your findings, analysis, or work product addressing the task.",
  "clarificationQuestions": ["Optional: Any critical questions you need answered to proceed"]
}
`;

    const userPrompt = `
User Goal:
${userGoal}

Task Assigned to you:
${task.title}
${task.description}

Current Execution Context (Previous tasks from other executives):
${JSON.stringify(executionContext, null, 2)}
`;

    try {
      const rawOutput = await ProviderManager.getInstance().generate(systemPrompt, userPrompt);
      
      const validation = EvidenceValidator.validate(rawOutput, null, userGoal);
      if (validation.warnings.length > 0) {
        console.warn(`Executive Agent (${this.role}) Validation Warnings:`, validation.warnings);
      }
      
      const startIndex = rawOutput.indexOf('{');
      const endIndex = rawOutput.lastIndexOf('}');
      if (startIndex === -1 || endIndex === -1) {
        throw new Error("No JSON object found in response.");
      }
      const jsonString = rawOutput.substring(startIndex, endIndex + 1);
      return JSON.parse(jsonString) as ExecutiveTaskResult;
    } catch (err: any) {
      console.error(`Failed to execute task for ${this.role}:`, err);
      return {
        status: "failed",
        output: `Error executing task: ${err.message}`
      };
    }
  }

  public getRole(): string {
    return this.role;
  }
}
