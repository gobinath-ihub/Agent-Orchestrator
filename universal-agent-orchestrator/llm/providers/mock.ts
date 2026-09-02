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
    
    let agentRecommendations: { agentRole: string; classification: string; reason: string }[] = [];
    let selectedAgents: string[] = [];
    let requiredExpertise: string[] = [];
    let tasks: { id: string; title: string; description: string; assignedAgent: string; requiredCapabilities: string[]; dependencies: string[]; priority?: string; expectedOutput?: string; }[] = [];
    
    if (text.includes("fraud") || text.includes("security")) {
      requiredExpertise = ["security", "technology", "data_science"];
      agentRecommendations = [
        { agentRole: "CTO", classification: "ESSENTIAL", reason: "Technical architecture is required for the solution." },
        { agentRole: "CISO", classification: "ESSENTIAL", reason: "Security and fraud controls are required." },
        { agentRole: "CDO", classification: "ESSENTIAL", reason: "Data strategy and AI models for fraud detection." },
        { agentRole: "CFO", classification: "RECOMMENDED", reason: "Financial feasibility analysis." },
        { agentRole: "CPO", classification: "RECOMMENDED", reason: "Product strategy for security features." },
        { agentRole: "COO", classification: "RECOMMENDED", reason: "Operational logistics." },
        { agentRole: "CMO", classification: "NOT_REQUIRED", reason: "No marketing requirements for internal fraud models." }
      ];
      selectedAgents = ["CTO", "CISO", "CDO", "CFO", "CPO", "COO"];
      
      const t1 = randomUUID();
      const t2 = randomUUID();
      const t3 = randomUUID();
      const t4 = randomUUID();
      const t5 = randomUUID();
      const t6 = randomUUID();
      
      tasks = [
        { id: t1, title: "Define Technical Architecture", description: "Design the technical architecture", assignedAgent: "CTO", requiredCapabilities: ["software_architecture"], dependencies: [], priority: "high", expectedOutput: "Architecture diagram" },
        { id: t2, title: "Define Security Requirements", description: "Process the security requirements and threat analysis.", assignedAgent: "CISO", requiredCapabilities: ["security_architecture"], dependencies: [t1] },
        { id: t3, title: "Develop AI Fraud Models", description: "Build machine learning models to detect fraud.", assignedAgent: "CDO", requiredCapabilities: ["ai_modeling"], dependencies: [t2] },
        { id: t4, title: "Financial Feasibility Analysis", description: "Analyze cost of fraud implementation.", assignedAgent: "CFO", requiredCapabilities: ["financial_analysis"], dependencies: [t1] },
        { id: t5, title: "Security Product Strategy", description: "Prioritize user experience for secure platform.", assignedAgent: "CPO", requiredCapabilities: ["product_strategy"], dependencies: [t3, t4] },
        { id: t6, title: "Operational Execution Plan", description: "Ensure operational alignment.", assignedAgent: "COO", requiredCapabilities: ["operations_management"], dependencies: [t5] }
      ];
    } else if (text.includes("expansion") || text.includes("international")) {
      agentRecommendations = [
        { agentRole: "CSO", classification: "REQUIRED", reason: "Strategy required for market expansion." },
        { agentRole: "CFO", classification: "ESSENTIAL", reason: "Financial analysis for new markets." },
        { agentRole: "COO", classification: "ESSENTIAL", reason: "Logistics for international deployment." },
        { agentRole: "CLO", classification: "RECOMMENDED", reason: "Legal compliance in new jurisdictions." },
        { agentRole: "CMO", classification: "ESSENTIAL", reason: "Go-to-market marketing strategy." },
        { agentRole: "CRO", classification: "ESSENTIAL", reason: "Revenue generation strategy." },
        { agentRole: "CTO", classification: "NOT_REQUIRED", reason: "No core technology changes needed for market expansion." }
      ];
      selectedAgents = ["CSO", "CFO", "COO", "CLO", "CMO", "CRO"];
      tasks = [
        { id: randomUUID(), title: "Market Expansion Strategy", description: "Analyze international market opportunity.", assignedAgent: "CSO", requiredCapabilities: ["market_strategy"], dependencies: [] },
        { id: randomUUID(), title: "International Financial Analysis", description: "Assess financial risk and budget.", assignedAgent: "CFO", requiredCapabilities: ["financial_analysis"], dependencies: [] },
        { id: randomUUID(), title: "Global Operations Plan", description: "Establish international operations logistics.", assignedAgent: "COO", requiredCapabilities: ["operations_management"], dependencies: [] },
        { id: randomUUID(), title: "Regulatory Compliance Review", description: "Ensure compliance with international laws.", assignedAgent: "CLO", requiredCapabilities: ["regulatory_compliance"], dependencies: [] },
        { id: randomUUID(), title: "International Go-To-Market", description: "Position brand in new markets.", assignedAgent: "CMO", requiredCapabilities: ["marketing_strategy"], dependencies: [] },
        { id: randomUUID(), title: "International Sales Strategy", description: "Establish revenue planning.", assignedAgent: "CRO", requiredCapabilities: ["sales_strategy"], dependencies: [] }
      ];
    } else if (text.includes("training") || text.includes("hr") || text.includes("skills")) {
      agentRecommendations = [
        { agentRole: "CHRO", classification: "REQUIRED", reason: "Workforce and employee training oversight." },
        { agentRole: "CTO", classification: "ESSENTIAL", reason: "Technical enablement for AI skills." },
        { agentRole: "COO", classification: "RECOMMENDED", reason: "Operationalize training programs." },
        { agentRole: "CPO", classification: "RECOMMENDED", reason: "Product strategy for internal tools." },
        { agentRole: "CFO", classification: "NOT_REQUIRED", reason: "No budget requirements explicitly stated." }
      ];
      selectedAgents = ["CHRO", "CTO", "COO", "CPO"];
      tasks = [
        { id: randomUUID(), title: "Workforce Training Plan", description: "Design company-wide AI training.", assignedAgent: "CHRO", requiredCapabilities: ["human_resources"], dependencies: [] },
        { id: randomUUID(), title: "AI Technical Enablement", description: "Provide technical tools for AI training.", assignedAgent: "CTO", requiredCapabilities: ["engineering_strategy"], dependencies: [] },
        { id: randomUUID(), title: "Training Logistics", description: "Manage training operations across org.", assignedAgent: "COO", requiredCapabilities: ["operations_management"], dependencies: [] },
        { id: randomUUID(), title: "Internal Tool Adoption", description: "Drive adoption of internal AI tools.", assignedAgent: "CPO", requiredCapabilities: ["product_strategy"], dependencies: [] }
      ];
    } else if (text.includes("e-commerce") || text.includes("product") || text.includes("launch")) {
      agentRecommendations = [
        { agentRole: "CPO", classification: "REQUIRED", reason: "Product strategy and user experience for the new platform." },
        { agentRole: "CTO", classification: "ESSENTIAL", reason: "Technical infrastructure for the platform." },
        { agentRole: "CMO", classification: "ESSENTIAL", reason: "Go-to-market and user acquisition strategy." },
        { agentRole: "CFO", classification: "RECOMMENDED", reason: "Budgeting and financial forecasting." },
        { agentRole: "COO", classification: "RECOMMENDED", reason: "Logistics and operational readiness." },
        { agentRole: "CRO", classification: "RECOMMENDED", reason: "Sales and revenue strategy." },
        { agentRole: "CISO", classification: "NOT_REQUIRED", reason: "Security is handled implicitly by standard infrastructure." }
      ];
      selectedAgents = ["CPO", "CTO", "CMO", "CFO", "COO", "CRO"];
      tasks = [
        { id: randomUUID(), title: "Define Product Roadmap", description: "Design the core product features.", assignedAgent: "CPO", requiredCapabilities: ["product_strategy"], dependencies: [] },
        { id: randomUUID(), title: "Architecture Design", description: "Build scalable technical architecture.", assignedAgent: "CTO", requiredCapabilities: ["software_architecture"], dependencies: [] },
        { id: randomUUID(), title: "Launch Marketing Plan", description: "Design marketing campaigns for product launch.", assignedAgent: "CMO", requiredCapabilities: ["marketing_strategy"], dependencies: [] },
        { id: randomUUID(), title: "Financial Forecast", description: "Project revenue and cost for the launch.", assignedAgent: "CFO", requiredCapabilities: ["financial_analysis"], dependencies: [] },
        { id: randomUUID(), title: "Operations Readiness", description: "Prepare support and operations for launch.", assignedAgent: "COO", requiredCapabilities: ["operations_management"], dependencies: [] },
        { id: randomUUID(), title: "Sales Strategy", description: "Define revenue generation plans.", assignedAgent: "CRO", requiredCapabilities: ["sales_strategy"], dependencies: [] }
      ];
    } else {
      agentRecommendations = [
        { agentRole: "CTO", classification: "ESSENTIAL", reason: "Technical architecture is required for the solution." },
        { agentRole: "CPO", classification: "ESSENTIAL", reason: "Product strategy is required for the solution." },
        { agentRole: "CFO", classification: "NOT_REQUIRED", reason: "No financial requirements." }
      ];
      selectedAgents = ["CTO", "CPO"];
      tasks = [
        { id: randomUUID(), title: "Define Technical Architecture", description: `Design the technical architecture relevant to: ${goalDescription}`, assignedAgent: "CTO", requiredCapabilities: ["software_architecture"], dependencies: [] },
        { id: randomUUID(), title: "Define Product Strategy", description: `Design the product strategy relevant to: ${goalDescription}`, assignedAgent: "CPO", requiredCapabilities: ["product_strategy"], dependencies: [] }
      ];
    }

    return {
      analysis: "Mock analysis of the goal based on the project and mission.",
      requiredExpertise,
      agentRecommendations,
      selectedAgents,
      unmetExpertise: [],
      tasks,
      dependencies: []
    };
  }

  async generateResponse(systemPrompt: string, message: string, apiKey?: string): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, 500));
    return `[Mock] I have received your message: "${message}". I will process this immediately.`;
  }
}
