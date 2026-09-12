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
    
    const text = (projectContext + " " + missionContext + " " + goalDescription).toLowerCase();
    
    let cSuiteLeaders: any[] = [];

    if (text.includes("fraud") || text.includes("security")) {
      cSuiteLeaders = [
        {
          role: "CTO",
          name: "Chief Technology Officer",
          reasoning: "Technical architecture is required for the solution.",
          capabilities: ["software_architecture", "technology"],
          responsibility: "Oversee the technical foundation.",
          systemPrompt: "You are the CTO responsible for technology.",
          priority: "required",
          tasks: [
            { title: "Define Technical Architecture", description: "Design the technical architecture", dependencies: [] }
          ]
        },
        {
          role: "CISO",
          name: "Chief Information Security Officer",
          reasoning: "Security and fraud controls are required.",
          capabilities: ["security_architecture"],
          responsibility: "Ensure platform security.",
          systemPrompt: "You are the CISO responsible for security.",
          priority: "required",
          tasks: [
            { title: "Define Security Requirements", description: "Process the security requirements and threat analysis.", dependencies: ["Define Technical Architecture"] }
          ]
        }
      ];
    } else {
      cSuiteLeaders = [
        {
          role: "CTO",
          name: "Chief Technology Officer",
          reasoning: "Technical architecture is required for the solution.",
          capabilities: ["software_architecture"],
          responsibility: "Oversee the technical foundation.",
          systemPrompt: "You are the CTO responsible for technology.",
          priority: "required",
          tasks: [
            { title: "Define Technical Architecture", description: `Design the technical architecture relevant to: ${goalDescription}`, dependencies: [] }
          ]
        },
        {
          role: "CPO",
          name: "Chief Product Officer",
          reasoning: "Product strategy is required for the solution.",
          capabilities: ["product_strategy"],
          responsibility: "Oversee product strategy.",
          systemPrompt: "You are the CPO responsible for product strategy.",
          priority: "required",
          tasks: [
            { title: "Define Product Strategy", description: `Design the product strategy relevant to: ${goalDescription}`, dependencies: [] }
          ]
        }
      ];
    }

    return {
      analysis: {
        summary: "Mock analysis of the goal based on the project and mission.",
        objective: goalDescription,
        requiredCapabilities: ["technology", "product"]
      },
      cSuiteLeaders
    };
  }

  async generateResponse(systemPrompt: string, message: string, apiKey?: string): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, 500));
    return `[Mock] I have received your message: "${message}". I will process this immediately.`;
  }
}
