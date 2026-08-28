import { ProviderManager } from "../llm/provider-manager.js";
import { FRAMEWORK_GUARDRAIL_PROMPT, EvidenceValidator } from "./framework-guardrails.js";
import { GroundingContext, ClarificationItem } from "./types.js";

export class ProblemGroundingEngine {
  public async extractEvidence(problemStatement: string, userAnswers?: ClarificationItem[]): Promise<GroundingContext> {
    const answeredItems = userAnswers ? userAnswers.filter(a => a.status === 'ANSWERED') : [];
    const hasAnswers = answeredItems.length > 0;
    
    let systemPrompt = `You are the Problem Grounding Engine, the single source of truth for evidence classification in the AI C-Suite.
Your responsibility is to analyze the submitted business problem statement and extract ONLY verifiable evidence.

${FRAMEWORK_GUARDRAIL_PROMPT}

INSTRUCTIONS:
1. Read the provided Business Problem.
2. Classify the information strictly into Explicit Facts, Reasonable Inferences, Missing Information, and Scope Boundaries.
3. Reject any unsupported assumptions.`;

    if (hasAnswers) {
      systemPrompt += `
4. You will also be provided with 'User-Provided Context (Clarifications)' which contains answers to previous missing information.
5. Extract these answers into the "userProvidedContext" array. Ensure the statement retains the original question context (e.g. "Target User Segment: Credit card holders").
6. If the user indicates an assumption (e.g. "assume X for testing"), label its classification as "TEST_ASSUMPTION".
7. Do NOT merge user answers into "explicitFacts". "explicitFacts" must ONLY contain facts from the Original Problem.
8. If critical problem-level information is STILL missing, list it in "missingInformation". Do not ask for technical executive dependencies here.`;
    }

    systemPrompt += `

You must respond ONLY with a valid JSON object matching this exact structure:
{
  "explicitFacts": [
    { "statement": "Strictly verifiable facts explicitly mentioned in the original problem.", "sourceType": "ORIGINAL_PROBLEM" }
  ],
  "userProvidedContext": [
    { "statement": "Information provided by the user in clarifications, formatted to include the question context.", "sourceType": "USER_PROVIDED_CONTEXT", "classification": "CONFIRMED" }
  ],
  "reasonableInferences": [
    { "statement": "Logical deductions based strictly on the facts.", "sourceType": "AI_INFERENCE" }
  ],
  "missingInformation": [
    { "statement": "Critical problem-level unknowns that must be clarified.", "sourceType": "ORIGINAL_PROBLEM" }
  ],
  "scopeBoundaries": [
    { "statement": "What is explicitly out of scope or unknown.", "sourceType": "ORIGINAL_PROBLEM" }
  ]
}
Note: userProvidedContext is optional if no user answers are provided.`;

    let userPrompt = `Business Problem:
${problemStatement}`;

    if (hasAnswers) {
      userPrompt += `\n\nUser-Provided Context (Clarifications):\n`;
      answeredItems.forEach(qa => {
        userPrompt += `Q: ${qa.question}\nA: ${qa.answer}\n\n`;
      });
    }

    try {
      const response = await ProviderManager.getInstance().generate(systemPrompt, userPrompt);
      const startIndex = response.indexOf('{');
      const endIndex = response.lastIndexOf('}');
      if (startIndex === -1 || endIndex === -1) {
        throw new Error("No JSON object found in response.");
      }
      const jsonString = response.substring(startIndex, endIndex + 1);
      const parsed = JSON.parse(jsonString) as GroundingContext;
      
      const validation = EvidenceValidator.validate(response, parsed, problemStatement);
      if (validation.warnings.length > 0) {
        console.warn("Grounding Engine Validation Warnings:", validation.warnings);
      }

      // Deep freeze the context to enforce immutability
      if (parsed.explicitFacts) Object.freeze(parsed.explicitFacts);
      if (parsed.userProvidedContext) Object.freeze(parsed.userProvidedContext);
      if (parsed.reasonableInferences) Object.freeze(parsed.reasonableInferences);
      if (parsed.missingInformation) Object.freeze(parsed.missingInformation);
      if (parsed.scopeBoundaries) Object.freeze(parsed.scopeBoundaries);
      return Object.freeze(parsed);
    } catch (error: any) {
      console.error("Failed to parse Problem Grounding Engine response:", error);
      return {
        explicitFacts: [{ statement: "Failed to extract explicit facts due to generation error.", sourceType: "ORIGINAL_PROBLEM" }],
        userProvidedContext: [],
        reasonableInferences: [],
        missingInformation: [{ statement: "Could not determine missing information.", sourceType: "ORIGINAL_PROBLEM" }],
        scopeBoundaries: []
      };
    }
  }
}
