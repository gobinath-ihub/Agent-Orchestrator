export interface CapabilityDefinition {
  name: string;
  aliases: string[];
}

export interface ExecutiveRole {
  role: string;
  title: string;
  description: string;
  capabilities: CapabilityDefinition[];
}

export const EXECUTIVE_REGISTRY: ExecutiveRole[] = [
  {
    role: "CTO",
    title: "Chief Technology Officer",
    description: "Focuses on technology strategy, infrastructure, architecture, and technical innovation.",
    capabilities: [
      { name: "Technology Modernization", aliases: ["Tech Modernization", "Modernization", "Technology Transformation", "Digital Transformation"] },
      { name: "Software Architecture", aliases: ["System Architecture", "Architecture", "Software Design", "System Design"] },
      { name: "Scalability", aliases: ["Scale", "Scaling", "Performance Scaling", "High Availability"] },
      { name: "Technical Debt", aliases: ["Tech Debt", "Code Debt", "Legacy Code", "Technical Liability"] },
      { name: "Infrastructure", aliases: ["Platform", "Cloud Infrastructure", "DevOps", "Platform Engineering"] }
    ]
  },
  {
    role: "CFO",
    title: "Chief Financial Officer",
    description: "Focuses on financial planning, budget management, ROI, and financial risk.",
    capabilities: [
      { name: "Financial Planning", aliases: ["Finance Planning", "Fiscal Planning", "Financial Strategy"] },
      { name: "Budgeting", aliases: ["Budget Management", "Budget Control", "Financial Budgeting"] },
      { name: "ROI Analysis", aliases: ["Return on Investment", "ROI", "Investment Analysis", "Cost-Benefit Analysis"] },
      { name: "Cost Reduction", aliases: ["Cost Optimization", "Cost Savings", "Expense Reduction", "Spend Optimization"] },
      { name: "Financial Risk Management", aliases: ["Financial Risk", "Fiscal Risk", "Economic Risk", "Finance Risk"] }
    ]
  },
  {
    role: "COO",
    title: "Chief Operating Officer",
    description: "Focuses on business operations, supply chain, execution, and operational efficiency.",
    capabilities: [
      { name: "Operational Efficiency", aliases: ["Operations Efficiency", "Operational Excellence", "Process Efficiency", "Ops Efficiency"] },
      { name: "Supply Chain", aliases: ["Supply Chain Management", "Logistics", "Supply Chain Operations"] },
      { name: "Process Optimization", aliases: ["Process Improvement", "Process Engineering", "Workflow Optimization", "Business Process Optimization"] },
      { name: "Execution Strategy", aliases: ["Strategy Execution", "Operational Execution", "Delivery Management"] },
      { name: "Resource Allocation", aliases: ["Resource Management", "Capacity Planning", "Resource Planning", "Workforce Allocation"] }
    ]
  },
  {
    role: "CMO",
    title: "Chief Marketing Officer",
    description: "Focuses on marketing strategy, brand perception, customer acquisition, and market positioning.",
    capabilities: [
      { name: "Marketing Strategy", aliases: ["Marketing Plan", "Go-to-Market Strategy", "GTM Strategy", "Marketing Approach"] },
      { name: "Brand Management", aliases: ["Brand Strategy", "Brand Positioning", "Brand Identity", "Brand Equity"] },
      { name: "Customer Acquisition", aliases: ["Acquisition", "User Acquisition", "Lead Generation", "Customer Growth"] },
      { name: "Market Positioning", aliases: ["Positioning", "Market Position", "Competitive Positioning", "Market Entry"] },
      { name: "Advertising", aliases: ["Ad Campaigns", "Paid Media", "Digital Advertising", "Marketing Communications"] }
    ]
  },
  {
    role: "CPO",
    title: "Chief Product Officer",
    description: "Focuses on product strategy, user experience, product-market fit, and feature roadmaps.",
    capabilities: [
      { name: "Product Strategy", aliases: ["Product Planning", "Product Vision", "Product Direction", "Product Roadmap"] },
      { name: "User Experience (UX)", aliases: ["UX", "User Experience Design", "UX Design", "Customer Experience", "CX"] },
      { name: "Product-Market Fit", aliases: ["PMF", "Market Fit", "Product Market Fit", "Product Validation"] },
      { name: "Feature Roadmap", aliases: ["Product Roadmap", "Feature Planning", "Release Planning", "Product Backlog"] },
      { name: "Customer Retention", aliases: ["Retention", "User Retention", "Churn Reduction", "Customer Loyalty"] }
    ]
  },
  {
    role: "CSO",
    title: "Chief Strategy Officer",
    description: "Focuses on long-term corporate strategy, competitive analysis, and business alignment.",
    capabilities: [
      { name: "Corporate Strategy", aliases: ["Business Strategy", "Strategic Planning", "Corporate Planning", "Enterprise Strategy"] },
      { name: "Competitive Analysis", aliases: ["Competitor Analysis", "Market Analysis", "Competitive Intelligence", "Market Research"] },
      { name: "Mergers & Acquisitions", aliases: ["M&A", "Mergers and Acquisitions", "Acquisitions", "Corporate Development"] },
      { name: "Market Expansion", aliases: ["Market Growth", "Geographic Expansion", "International Expansion", "New Market Entry"] },
      { name: "Business Alignment", aliases: ["Strategic Alignment", "Organizational Alignment", "Goal Alignment", "Strategy Alignment"] }
    ]
  },
  {
    role: "CCO",
    title: "Chief Compliance Officer",
    description: "Focuses on regulatory compliance, legal boundaries, and corporate governance.",
    capabilities: [
      { name: "Regulatory Compliance", aliases: ["Compliance", "Regulatory Adherence", "Legal Compliance", "Regulatory Requirements"] },
      { name: "Legal Risk", aliases: ["Legal Exposure", "Litigation Risk", "Legal Liability", "Regulatory Risk"] },
      { name: "Corporate Governance", aliases: ["Governance", "Board Governance", "Corporate Policy", "Governance Framework"] },
      { name: "Policy Enforcement", aliases: ["Policy Compliance", "Policy Management", "Internal Controls", "Control Framework"] },
      { name: "Auditing", aliases: ["Audit", "Internal Audit", "Compliance Audit", "Audit Management"] }
    ]
  },
  {
    role: "CRO",
    title: "Chief Risk Officer",
    description: "Focuses on enterprise risk management, mitigation strategies, and threat assessment.",
    capabilities: [
      { name: "Enterprise Risk Management", aliases: ["ERM", "Risk Management", "Enterprise Risk", "Risk Framework"] },
      { name: "Threat Assessment", aliases: ["Risk Assessment", "Threat Analysis", "Risk Identification", "Vulnerability Assessment"] },
      { name: "Mitigation Strategies", aliases: ["Risk Mitigation", "Risk Response", "Contingency Planning", "Risk Treatment"] },
      { name: "Business Continuity", aliases: ["BCP", "Disaster Recovery", "Resilience Planning", "Continuity Planning"] }
    ]
  },
  {
    role: "CISO",
    title: "Chief Information Security Officer",
    description: "Focuses on cybersecurity, data privacy, and IT threat landscapes.",
    capabilities: [
      { name: "Cybersecurity", aliases: ["Information Security", "InfoSec", "Security", "IT Security", "Cyber Security"] },
      { name: "Data Privacy", aliases: ["Privacy", "Data Protection", "Privacy Compliance", "GDPR", "Data Governance"] },
      { name: "IT Security", aliases: ["Information Technology Security", "Technology Security", "Systems Security"] },
      { name: "Vulnerability Management", aliases: ["Vulnerability Assessment", "Vuln Management", "Patch Management", "Security Scanning"] },
      { name: "Compliance (IT)", aliases: ["IT Compliance", "Security Compliance", "Regulatory Compliance (IT)", "SOC2", "ISO27001"] }
    ]
  },
  {
    role: "CDO",
    title: "Chief Data Officer",
    description: "Focuses on data governance, analytics, machine learning strategies, and data utilization.",
    capabilities: [
      { name: "Data Strategy", aliases: ["Data Planning", "Data Roadmap", "Data Vision", "Data Architecture"] },
      { name: "Analytics", aliases: ["Data Analytics", "Business Analytics", "Advanced Analytics", "Data Analysis"] },
      { name: "Machine Learning", aliases: ["ML", "AI", "Artificial Intelligence", "Predictive Modeling", "Data Science"] },
      { name: "Data Governance", aliases: ["Data Management", "Data Quality", "Data Stewardship", "Data Policy"] },
      { name: "Business Intelligence", aliases: ["BI", "Reporting", "Dashboards", "Data Visualization", "Self-Service Analytics"] }
    ]
  },
  {
    role: "CHRO",
    title: "Chief Human Resources Officer",
    description: "Focuses on organizational structure, talent acquisition, culture, and change management.",
    capabilities: [
      { name: "Talent Acquisition", aliases: ["Recruiting", "Hiring", "Talent Attraction", "Recruitment", "Staffing"] },
      { name: "Change Management", aliases: ["Organizational Change", "Change Leadership", "Transformation Management", "Change Control"] },
      { name: "Organizational Structure", aliases: ["Org Design", "Organizational Design", "Structure", "Reporting Lines"] },
      { name: "Employee Retention", aliases: ["Retention", "Talent Retention", "Employee Engagement", "Attrition Reduction"] },
      { name: "Corporate Culture", aliases: ["Culture", "Organizational Culture", "Workplace Culture", "Cultural Transformation"] }
    ]
  },
  {
    role: "CMO_MED",
    title: "Chief Medical Officer",
    description: "Focuses on medical clinical operations, patient care strategies, and health regulations.",
    capabilities: [
      { name: "Clinical Operations", aliases: ["Clinical Management", "Medical Operations", "Clinical Governance"] },
      { name: "Patient Care", aliases: ["Patient Experience", "Clinical Care", "Patient Outcomes", "Care Delivery"] },
      { name: "Healthcare Regulations", aliases: ["Health Regulations", "Medical Compliance", "HIPAA", "Healthcare Compliance"] },
      { name: "Medical Quality Assurance", aliases: ["Quality Assurance", "Clinical Quality", "Patient Safety", "Medical Standards"] }
    ]
  },
  {
    role: "CSCO",
    title: "Chief Supply Chain Officer",
    description: "Focuses on supply chain logistics, vendor management, and procurement.",
    capabilities: [
      { name: "Supply Chain Logistics", aliases: ["Logistics", "Transportation", "Distribution", "Freight Management"] },
      { name: "Vendor Management", aliases: ["Supplier Management", "Vendor Relations", "Procurement Management", "Third-Party Management"] },
      { name: "Procurement", aliases: ["Purchasing", "Sourcing", "Procurement Operations", "Strategic Sourcing"] },
      { name: "Inventory Optimization", aliases: ["Inventory Management", "Stock Optimization", "Inventory Control", "Demand Planning"] },
      { name: "Distribution", aliases: ["Distribution Management", "Warehousing", "Fulfillment", "Last Mile"] }
    ]
  },
  {
    role: "CCustoO",
    title: "Chief Customer Officer",
    description: "Focuses on overall customer satisfaction, support, and customer success strategies.",
    capabilities: [
      { name: "Customer Satisfaction", aliases: ["CSAT", "Customer Happiness", "Client Satisfaction", "Satisfaction Metrics"] },
      { name: "Customer Support", aliases: ["Support", "Help Desk", "Technical Support", "Customer Service"] },
      { name: "Customer Success", aliases: ["Success", "Client Success", "Account Management", "Customer Onboarding"] },
      { name: "Client Relationship Management", aliases: ["CRM", "Relationship Management", "Account Management", "Client Engagement"] }
    ]
  }
];

export class ExecutiveRegistry {
  public static getAllRoles(): ExecutiveRole[] {
    return EXECUTIVE_REGISTRY;
  }

  public static getRoleDefinitionsAsString(): string {
    return EXECUTIVE_REGISTRY.map(r => `- ${r.role} (${r.title}): ${r.description} Capabilities: ${r.capabilities.map(c => c.name).join(", ")}`).join("\n");
  }

  public static getExecutiveOrder(): string[] {
    return ["CEO", "COO", "CTO", "CFO", "CPO", "CMO", "CSO", "CHRO", "CLO", "CCO", "CRO", "CISO", "CDO", "CMO_MED", "CSCO", "CCustoO"];
  }

  public static normalizeCapability(capability: string): string {
    return capability
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/\b(s|es|ies)\b$/, '');
  }

  public static findExecutiveForCapability(capability: string): { role: ExecutiveRole; capability: CapabilityDefinition; matchType: 'exact' | 'alias' } | null {
    const normalizedInput = this.normalizeCapability(capability);

    for (const executive of EXECUTIVE_REGISTRY) {
      for (const cap of executive.capabilities) {
        const normalizedCap = this.normalizeCapability(cap.name);
        if (normalizedInput === normalizedCap) {
          return { role: executive, capability: cap, matchType: 'exact' };
        }
        for (const alias of cap.aliases) {
          const normalizedAlias = this.normalizeCapability(alias);
          if (normalizedInput === normalizedAlias) {
            return { role: executive, capability: cap, matchType: 'alias' };
          }
        }
      }
    }
    return null;
  }

  public static selectExecutivesForCapabilities(capabilities: string[]): Array<{
    role: string;
    title: string;
    triggeringCapability: string;
    matchType: 'exact' | 'alias';
  }> {
    const seenRoles = new Set<string>();
    const selected: Array<{
      role: string;
      title: string;
      triggeringCapability: string;
      matchType: 'exact' | 'alias';
    }> = [];

    for (const capability of capabilities) {
      const normalizedCapability = this.normalizeCapability(capability);
      const match = this.findExecutiveForCapability(normalizedCapability);
      if (match && !seenRoles.has(match.role.role)) {
        seenRoles.add(match.role.role);
        selected.push({
          role: match.role.role,
          title: match.role.title,
          triggeringCapability: capability,
          matchType: match.matchType
        });
      }
    }

    const order = this.getExecutiveOrder();
    selected.sort((a, b) => {
      const aIndex = order.indexOf(a.role);
      const bIndex = order.indexOf(b.role);
      return (aIndex === -1 ? 999 : aIndex) - (bIndex === -1 ? 999 : bIndex);
    });

    return selected;
  }
}
