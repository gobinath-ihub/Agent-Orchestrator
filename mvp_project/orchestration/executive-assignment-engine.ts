import { ProviderManager } from "../llm/provider-manager.js";
import { SelectedExecutive } from "./executive-selection-engine.js";
import { FRAMEWORK_GUARDRAIL_PROMPT, EvidenceValidator } from "./framework-guardrails.js";

export interface ExecutiveAssignment {
  role: string;
  title: string;
  taskTitle: string;
  taskObjective: string;
  reasonForAssignment: string;
  requiredCapabilities: string[];
  subtasks: string[];
}

export class ExecutiveAssignmentEngine {
  public async generateAssignments(
    groundingContext: string, 
    selectedExecutives: SelectedExecutive[],
    problemStatement: string
  ): Promise<ExecutiveAssignment[]> {
    
    const executivesList = selectedExecutives.map(e => `- ${e.role} (${e.title}): ${e.reasoning}`).join("\n");

    const systemPrompt = `You are the Executive Assignment Engine. Your responsibility is to generate a bespoke, unique assignment for each executive selected by the CEO.

${FRAMEWORK_GUARDRAIL_PROMPT}

INSTRUCTIONS:
1. Read the provided Grounding Context and the list of Selected Executives.
2. For each selected executive, create a highly tailored assignment that addresses their specific domain expertise in the context of the business problem.
3. Ensure that NO two executives receive identical prompts or overlapping responsibilities.
4. The assignment must include: role, title, taskTitle, taskObjective, reasonForAssignment, requiredCapabilities, and subtasks. Each subtask must contribute directly to the parent executive task. Avoid generic subtasks.

You must respond ONLY with a valid JSON array of objects matching this exact structure:
[
  {
    "role": "CTO",
    "title": "Chief Technology Officer",
    "taskTitle": "Technical Architecture Analysis",
    "taskObjective": "Analyze the technology domain constraints mentioned in the problem.",
    "reasonForAssignment": "The problem involves modernizing legacy architecture.",
    "requiredCapabilities": ["System Architecture", "Performance Optimization"],
    "subtasks": ["Identify technology challenges in the problem statement", "Document technical boundaries", "Analyze system performance bottlenecks"]
  }
]`;

    const userPrompt = `Business Problem:
${groundingContext}

Selected Executives:
${executivesList}`;

    try {
      const response = await ProviderManager.getInstance().generate(systemPrompt, userPrompt);
      
      // Robustly extract JSON array in case the model adds preamble/postamble
      const startIndex = response.indexOf('[');
      const endIndex = response.lastIndexOf(']');
      
      if (startIndex === -1 || endIndex === -1) {
        throw new Error("No JSON array found in response.");
      }
      
      const jsonString = response.substring(startIndex, endIndex + 1);
      const assignments = JSON.parse(jsonString) as ExecutiveAssignment[];
      
      const validation = EvidenceValidator.validate(response, null, problemStatement);
      if (validation.warnings.length > 0) {
        console.warn("Executive Assignment Engine Validation Warnings:", validation.warnings);
      }
      
      return assignments;
    } catch (error: any) {
      console.error("Failed to parse Executive Assignment Engine response:", error);
      // Fallback in case of JSON parsing error from the model
      return selectedExecutives.map(exec => ({
        role: exec.role,
        title: exec.title,
        taskTitle: "Domain Analysis",
        taskObjective: "Analyze the business problem from your domain perspective.",
        reasonForAssignment: exec.reasoning,
        requiredCapabilities: [exec.triggeringCapability || "Domain Expertise"],
        subtasks: ["Review problem statement", "Identify domain-specific impacts", "Assess domain risks"]
      }));
    }
  }
}
