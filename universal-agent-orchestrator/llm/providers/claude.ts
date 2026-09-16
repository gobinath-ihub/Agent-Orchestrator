import { LLMPlanOutput, LLMProvider } from "./interface";
import { randomUUID } from "crypto";
import { OrchestrationError } from "../../core/orchestrator/errors";
import Anthropic from "@anthropic-ai/sdk";

export class ClaudeProvider implements LLMProvider {
  name = "claude";

  isConfigured(): boolean {
    return !!process.env.ANTHROPIC_API_KEY;
  }

  async analyzeGoal(prompt: string, apiKeyOverride?: string): Promise<LLMPlanOutput> {
    const apiKey = apiKeyOverride || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is missing. Please configure it in the environment variables.");
    }

    const anthropic = new Anthropic({ apiKey });
    const model = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-20240620";

    try {
      console.log(`[LLM] Provider: Claude | Initiating request to ${model}`);
      
      const response = await anthropic.messages.create({
        model: model,
        max_tokens: 4096,
        temperature: 0.2,
        messages: [{ role: "user", content: prompt + "\n\nCRITICAL: You must output ONLY a valid JSON object matching the requested schema. Do not output markdown code blocks. Do not add any text before or after the JSON." }]
      });

      const content = response.content[0].type === 'text' ? response.content[0].text : "";
      
      const startIndex = content.indexOf('{');
      const endIndex = content.lastIndexOf('}');
      if (startIndex === -1 || endIndex === -1) {
        throw new OrchestrationError("The AI service returned an unparseable response.", "LLM_INVALID_RESPONSE", true);
      }
      
      const jsonStr = content.substring(startIndex, endIndex + 1);
      const parsed = JSON.parse(jsonStr) as LLMPlanOutput;
      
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
      console.error("Failed to parse Claude LLM output", e);
      throw new OrchestrationError("Network error contacting AI service.", "LLM_PROVIDER_UNAVAILABLE", true);
    }
  }

  async generateResponse(systemPrompt: string, userMessage: string, apiKeyOverride?: string): Promise<string> {
    const apiKey = apiKeyOverride || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is missing.");
    }

    const anthropic = new Anthropic({ apiKey });
    const model = process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-20240620";

    try {
      const response = await anthropic.messages.create({
        model: model,
        max_tokens: 1024,
        temperature: 0.7,
        system: systemPrompt,
        messages: [{ role: "user", content: userMessage }]
      });

      return response.content[0].type === 'text' ? response.content[0].text : "";
    } catch (e: any) {
      throw new Error(`Claude API Error: ${e.message}`);
    }
  }
}
