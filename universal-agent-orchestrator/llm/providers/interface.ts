export interface LLMPlanOutput {
  analysis: string;
  requiredExpertise: string[];
  agentRecommendations: {
    agentRole: string;
    classification: string;
    reason: string;
  }[];
  selectedAgents: string[];
  unmetExpertise?: {
    capability: string;
    note: string;
  }[];
  tasks: {
    id: string;
    title: string;
    description: string;
    assignedAgent: string;
    requiredCapabilities?: string[];
    dependencies?: string[];
    priority?: string;
    expectedOutput?: string;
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
