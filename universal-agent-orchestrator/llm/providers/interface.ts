export interface LLMPlanOutput {
  analysis: {
    summary: string;
    objective: string;
    requiredCapabilities: string[];
  };
  dynamicAgents: {
    name: string;
    role: string;
    description: string;
    capabilities: string[];
    responsibility: string;
    systemPrompt: string;
    priority: "required" | "essential" | "recommended";
    tasks: {
      title: string;
      description: string;
      dependencies: string[];
    }[];
  }[];
  dependencies?: {
    from: string;
    to: string;
    reason: string;
  }[];
}

export interface LLMProvider {
  name: string;
  isConfigured(): boolean;
  analyzeGoal(projectContext: string, missionContext: string, goalDescription: string, apiKey?: string): Promise<LLMPlanOutput>;
  generateResponse?(systemPrompt: string, message: string, apiKey?: string): Promise<string>;
}
