import { randomUUID } from "crypto";
import { LLMPlanOutput, LLMProvider } from "./interface";

export class MockProvider implements LLMProvider {
  name = "mock";

  isConfigured(): boolean {
    return true; // Mock is always configured
  }

  async analyzeGoal(projectContext: string, missionContext: string, goalDescription: string, apiKey?: string): Promise<LLMPlanOutput> {
    // Simulate network delay and processing time
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const taskId1 = randomUUID();
    const taskId2 = randomUUID();

    return {
      analysis: "Mock analysis of the goal based on the project and mission.",
      selectedExecutives: [
        {
          role: "CTO",
          reason: "Technical architecture is required for the solution.",
          tasks: [
            {
              id: taskId1,
              title: "Define Technical Architecture",
              description: `Design the technical architecture relevant to: ${goalDescription}`,
              requiredCapabilities: ["software_architecture"],
              dependencies: []
            }
          ]
        },
        {
          role: "CISO",
          reason: "Security and fraud controls are required.",
          tasks: [
            {
              id: taskId2,
              title: "Define Security Requirements",
              description: "Process the security requirements and threat analysis.",
              requiredCapabilities: ["security_architecture", "threat_analysis"],
              dependencies: [taskId1]
            }
          ]
        }
      ]
    };
  }
}
