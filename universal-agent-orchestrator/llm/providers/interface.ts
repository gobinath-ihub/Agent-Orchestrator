export interface LLMPlanOutput {
  analysis?: string;
  selectedExecutives: {
    role: string;
    reason: string;
    tasks: {
      id: string;
      title: string;
      description: string;
      requiredCapabilities: string[];
      dependencies: string[];
    }[];
  }[];
}

export interface LLMProvider {
  name: string;
  isConfigured(): boolean;
  analyzeGoal(projectContext: string, missionContext: string, goalDescription: string, apiKey?: string): Promise<LLMPlanOutput>;
}
