import { ProviderManager } from "../llm/provider-manager.js";
import { FRAMEWORK_GUARDRAIL_PROMPT } from "./framework-guardrails.js";
import { ProvenanceItem, ClarificationItem } from "./types.js";

export class ContextEnrichmentEngine {
  public async generateClarificationQuestions(missingInfo: ProvenanceItem[], problemStatement: string): Promise<ClarificationItem[]> {
    if (!missingInfo || missingInfo.length === 0) return [];

    const systemPrompt = `You are the Context Enrichment Engine of the AI C-Suite.
Your responsibility is to generate clear, concise clarification questions for the user based on the missing information detected in the business problem.

${FRAMEWORK_GUARDRAIL_PROMPT}

INSTRUCTIONS:
1. Review the provided Missing Information list and the Original Problem.
2. Generate EXACTLY ONE user-facing clarification question per item in the Missing Information list, up to a MAXIMUM OF 5 QUESTIONS total.
3. Questions must be direct, professional, and easy for the user to answer.
4. Do NOT ask unnecessary or redundant questions. Prioritize the most critical missing business context.
5. Do NOT ask questions about specific technical dependencies, architecture, or regulatory specifics unless fundamentally required to understand the core problem.

You must respond ONLY with a valid JSON array of objects matching this exact structure (no markdown fences, just pure JSON):
[
  {
    "questionId": "target_user_segment",
    "question": "What is the target geographic market for this expansion?"
  },
  {
    "questionId": "success_metrics",
    "question": "What are the primary success metrics for this project?"
  }
]`;

    const userPrompt = `
Original Problem:
${problemStatement}

Missing Information:
${JSON.stringify(missingInfo.map(m => m.statement), null, 2)}
`;

    try {
      const response = await ProviderManager.getInstance().generate(systemPrompt, userPrompt);
      const startIndex = response.indexOf('[');
      const endIndex = response.lastIndexOf(']');
      if (startIndex === -1 || endIndex === -1) {
         return missingInfo.map(info => `Could you please clarify: ${info}?`);
      }
      const jsonString = response.substring(startIndex, endIndex + 1);
      const parsed = JSON.parse(jsonString) as { questionId: string, question: string }[];
      
      const toClarificationItem = (q: { questionId: string, question: string }): ClarificationItem => ({
        questionId: q.questionId,
        question: q.question,
        answer: null,
        status: 'UNKNOWN',
        sourceType: 'USER_PROVIDED_CONTEXT'
      });

      // Ensure we have questions matching the length, or fallback
      if (parsed.length === 0) {
         return missingInfo.slice(0, 5).map((info, idx) => toClarificationItem({
           questionId: `fallback_q_${idx}`,
           question: `Could you please clarify: ${info.statement}?`
         }));
      }
      return parsed.slice(0, 5).map(toClarificationItem);
    } catch (error) {
      console.error("Failed to generate clarification questions:", error);
      return missingInfo.slice(0, 5).map((info, idx) => ({
        questionId: `fallback_q_${idx}`,
        question: `Could you please clarify: ${info.statement}?`,
        answer: null,
        status: 'UNKNOWN',
        sourceType: 'USER_PROVIDED_CONTEXT'
      }));
    }
  }
}
