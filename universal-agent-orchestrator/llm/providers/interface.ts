export interface LLMPlanOutput {
  analysis: {
    summary: string;
    objective: string;
    requiredCapabilities: string[];
  };
  cSuiteLeaders: {
    role: string;
    name: string;
    reasoning: string;
    capabilities: string[];
    responsibility: string;
    systemPrompt: string;
    priority: "required" | "essential" | "recommended";
    tasks: {
      title: string;
      description: string;
      type?: string;
      dependencies: string[];
    }[];
  }[];
}

export interface LLMSubPlanOutput {
  analysis: {
    summary: string;
    requiredSpecialists: string[];
  };
  dynamicAgents: {
    role: string;
    name: string;
    reasoning: string;
    capabilities: string[];
    tasks: {
      title: string;
      description: string;
      type?: string;
      dependencies: string[];
    }[];
  }[];
}

export interface LLMProvider {
  name: string;
  isConfigured(): boolean;
  analyzeGoal(prompt: string, apiKey?: string): Promise<LLMPlanOutput>;
  analyzeSubTasks?(prompt: string, apiKey?: string): Promise<LLMSubPlanOutput>;
  generateResponse?(systemPrompt: string, message: string, apiKey?: string): Promise<string>;
}
