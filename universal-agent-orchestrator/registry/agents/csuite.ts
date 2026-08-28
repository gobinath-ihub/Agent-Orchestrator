export interface CSuiteRole {
  role: string;
  name: string;
  description: string;
  capabilities: string[];
}

export const CSUITE_REGISTRY: CSuiteRole[] = [
  {
    role: "CEO",
    name: "Chief Executive Orchestrator",
    description: "Central orchestrator. Analyzes goals and delegates tasks to other executives.",
    capabilities: ["orchestration", "planning"]
  },
  {
    role: "CTO",
    name: "Chief Technology Officer",
    description: "Responsible for technical architecture, engineering strategy, and software development.",
    capabilities: ["software_architecture", "engineering_strategy", "technical_review"]
  },
  {
    role: "CPO",
    name: "Chief Product Officer",
    description: "Responsible for product strategy, user experience, and feature prioritization.",
    capabilities: ["product_strategy", "user_experience", "roadmap_planning"]
  },
  {
    role: "CFO",
    name: "Chief Financial Officer",
    description: "Responsible for financial risk, budget planning, and financial impact analysis.",
    capabilities: ["financial_analysis", "budgeting", "risk_assessment"]
  },
  {
    role: "COO",
    name: "Chief Operating Officer",
    description: "Responsible for operations, logistics, process execution, and team alignment.",
    capabilities: ["operations_management", "process_optimization", "logistics"]
  },
  {
    role: "CMO",
    name: "Chief Marketing Officer",
    description: "Responsible for go-to-market strategy, marketing, and brand positioning.",
    capabilities: ["marketing_strategy", "market_research", "branding"]
  },
  {
    role: "CDO",
    name: "Chief Data Officer",
    description: "Responsible for data strategy, data pipelines, AI models, and data governance.",
    capabilities: ["data_strategy", "ai_modeling", "data_engineering"]
  },
  {
    role: "CRO",
    name: "Chief Revenue Officer",
    description: "Responsible for sales strategy, revenue generation, and customer acquisition.",
    capabilities: ["sales_strategy", "revenue_planning", "customer_acquisition"]
  },
  {
    role: "CISO",
    name: "Chief Information Security Officer",
    description: "Responsible for security requirements, fraud controls, compliance, and threat prevention.",
    capabilities: ["security_architecture", "compliance", "threat_analysis"]
  },
  {
    role: "CGO",
    name: "Chief Governance Officer",
    description: "Responsible for risk management, governance, and regulatory compliance.",
    capabilities: ["risk_management", "governance", "regulatory_compliance"]
  }
];

export function getCSuiteRole(roleId: string): CSuiteRole | undefined {
  return CSUITE_REGISTRY.find(c => c.role.toUpperCase() === roleId.toUpperCase());
}
