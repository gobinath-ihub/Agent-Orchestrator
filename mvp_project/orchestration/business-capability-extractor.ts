import { createHash } from "crypto";
import { ExecutiveRegistry, EXECUTIVE_REGISTRY } from "./executive-registry.js";

// --- Interfaces ---

export interface DetectedCapability {
  capability: string;
  domain: string;
  evidence: string[];
  confidence: 'high' | 'medium';
}

export interface BusinessCapabilityProfile {
  detectedCapabilities: DetectedCapability[];
  eligibleExecutives: string[];
  capabilityFingerprint: string;
}

// --- Domain Signal Dictionary ---
// Maps contextual keywords (that may appear in problem statements) to registry capability names.

interface DomainSignal {
  keywords: string[];
  capability: string;
  domain: string;
}

const DOMAIN_SIGNALS: DomainSignal[] = [
  // CTO — Technology
  { domain: "Technology", capability: "Technology Modernization", keywords: [
    "technology", "tech", "modernization", "digital transformation", "legacy system", "migration", "upgrade", "modernize",
    "software", "application", "system upgrade", "technical", "IT infrastructure", "computing", "automation"
  ]},
  { domain: "Technology", capability: "Software Architecture", keywords: [
    "architecture", "software design", "system design", "microservice", "monolith", "API", "backend", "frontend",
    "codebase", "technical architecture", "system architecture", "platform design", "integration"
  ]},
  { domain: "Technology", capability: "Scalability", keywords: [
    "scalability", "scaling", "scale", "performance", "high availability", "load balancing", "throughput",
    "latency", "response time", "uptime", "downtime", "capacity", "server", "traffic"
  ]},
  { domain: "Technology", capability: "Technical Debt", keywords: [
    "technical debt", "tech debt", "legacy code", "refactor", "refactoring", "code quality", "maintenance burden",
    "deprecated", "outdated technology", "aging system"
  ]},
  { domain: "Technology", capability: "Infrastructure", keywords: [
    "infrastructure", "cloud", "devops", "deployment", "hosting", "server infrastructure", "platform engineering",
    "CI/CD", "containerization", "orchestration", "network", "data center"
  ]},

  // CFO — Finance
  { domain: "Finance", capability: "Financial Planning", keywords: [
    "financial", "finance", "fiscal", "financial planning", "financial strategy", "monetary", "funding",
    "capital", "investment", "financial model", "revenue", "profit", "loss", "earnings"
  ]},
  { domain: "Finance", capability: "Budgeting", keywords: [
    "budget", "budgeting", "budget management", "cost control", "spending", "expenditure", "financial allocation",
    "cost management", "fiscal management"
  ]},
  { domain: "Finance", capability: "ROI Analysis", keywords: [
    "ROI", "return on investment", "cost-benefit", "cost benefit", "investment analysis", "payback period",
    "break-even", "financial return", "value for money"
  ]},
  { domain: "Finance", capability: "Cost Reduction", keywords: [
    "cost reduction", "cost cutting", "cost optimization", "expense reduction", "savings", "cost savings",
    "spend optimization", "efficiency savings", "overhead reduction"
  ]},
  { domain: "Finance", capability: "Financial Risk Management", keywords: [
    "financial risk", "fiscal risk", "economic risk", "credit risk", "market risk", "liquidity risk",
    "financial exposure", "currency risk", "interest rate risk"
  ]},

  // COO — Operations
  { domain: "Operations", capability: "Operational Efficiency", keywords: [
    "operations", "operational", "efficiency", "operational efficiency", "operational excellence", "process efficiency",
    "workflow", "productivity", "throughput", "bottleneck", "streamline", "lean"
  ]},
  { domain: "Operations", capability: "Supply Chain", keywords: [
    "supply chain", "logistics", "supply chain management", "supplier", "sourcing", "delivery chain",
    "manufacturing", "production line", "assembly"
  ]},
  { domain: "Operations", capability: "Process Optimization", keywords: [
    "process optimization", "process improvement", "process engineering", "workflow optimization", "BPM",
    "business process", "standard operating procedure", "SOP", "six sigma", "kaizen"
  ]},
  { domain: "Operations", capability: "Execution Strategy", keywords: [
    "execution", "delivery", "implementation", "rollout", "deployment plan", "go-live",
    "project execution", "operational execution", "delivery management"
  ]},
  { domain: "Operations", capability: "Resource Allocation", keywords: [
    "resource allocation", "resource management", "capacity planning", "workforce allocation", "staffing levels",
    "resource planning", "team allocation", "manpower", "headcount"
  ]},

  // CMO — Marketing
  { domain: "Marketing", capability: "Marketing Strategy", keywords: [
    "marketing", "marketing strategy", "go-to-market", "GTM", "brand awareness", "campaigns",
    "marketing plan", "market strategy", "promotional"
  ]},
  { domain: "Marketing", capability: "Brand Management", keywords: [
    "brand", "branding", "brand management", "brand identity", "brand equity", "brand perception",
    "brand positioning", "brand reputation", "rebranding"
  ]},
  { domain: "Marketing", capability: "Customer Acquisition", keywords: [
    "customer acquisition", "user acquisition", "lead generation", "customer growth", "new customers",
    "acquisition funnel", "conversion", "sign-up", "onboarding new"
  ]},
  { domain: "Marketing", capability: "Market Positioning", keywords: [
    "market positioning", "competitive positioning", "market position", "market share", "market penetration",
    "market entry", "positioning strategy"
  ]},
  { domain: "Marketing", capability: "Advertising", keywords: [
    "advertising", "ad campaign", "paid media", "digital advertising", "ad spend", "media buying",
    "PPC", "social media ads", "display ads"
  ]},

  // CPO — Product
  { domain: "Product", capability: "Product Strategy", keywords: [
    "product", "product strategy", "product vision", "product direction", "product planning",
    "product development", "product lifecycle", "product line", "product portfolio"
  ]},
  { domain: "Product", capability: "User Experience (UX)", keywords: [
    "user experience", "UX", "UI", "usability", "user interface", "customer experience", "CX",
    "user journey", "design thinking", "user research", "accessibility"
  ]},
  { domain: "Product", capability: "Product-Market Fit", keywords: [
    "product-market fit", "product market fit", "PMF", "market fit", "product validation",
    "market validation", "demand validation"
  ]},
  { domain: "Product", capability: "Feature Roadmap", keywords: [
    "feature roadmap", "product roadmap", "feature planning", "release planning", "product backlog",
    "feature request", "feature prioritization", "sprint planning"
  ]},
  { domain: "Product", capability: "Customer Retention", keywords: [
    "customer retention", "retention", "churn", "churn reduction", "customer loyalty",
    "repeat customer", "loyalty program", "engagement", "NPS"
  ]},

  // CSO — Strategy
  { domain: "Strategy", capability: "Corporate Strategy", keywords: [
    "strategy", "strategic planning", "corporate strategy", "business strategy", "enterprise strategy",
    "long-term plan", "vision", "mission", "strategic direction", "strategic initiative"
  ]},
  { domain: "Strategy", capability: "Competitive Analysis", keywords: [
    "competitive analysis", "competitor", "competition", "competitive intelligence", "market analysis",
    "market research", "benchmarking", "industry analysis", "SWOT"
  ]},
  { domain: "Strategy", capability: "Mergers & Acquisitions", keywords: [
    "merger", "acquisition", "M&A", "takeover", "buyout", "corporate development",
    "divestiture", "joint venture", "partnership deal"
  ]},
  { domain: "Strategy", capability: "Market Expansion", keywords: [
    "market expansion", "market growth", "geographic expansion", "international expansion", "new market",
    "global expansion", "regional expansion", "scaling internationally"
  ]},
  { domain: "Strategy", capability: "Business Alignment", keywords: [
    "alignment", "strategic alignment", "organizational alignment", "goal alignment", "cross-functional",
    "cross-departmental", "synergy", "coherence"
  ]},

  // CCO — Compliance
  { domain: "Compliance", capability: "Regulatory Compliance", keywords: [
    "compliance", "regulatory", "regulation", "regulatory compliance", "legal compliance",
    "regulatory requirement", "statutory", "regulatory framework", "compliance mandate"
  ]},
  { domain: "Compliance", capability: "Legal Risk", keywords: [
    "legal risk", "litigation", "legal exposure", "legal liability", "lawsuit", "regulatory risk",
    "legal dispute", "contractual risk", "liability"
  ]},
  { domain: "Compliance", capability: "Corporate Governance", keywords: [
    "governance", "corporate governance", "board governance", "corporate policy", "governance framework",
    "board of directors", "fiduciary", "oversight"
  ]},
  { domain: "Compliance", capability: "Policy Enforcement", keywords: [
    "policy", "policy enforcement", "internal controls", "control framework", "policy compliance",
    "policy management", "standard enforcement"
  ]},
  { domain: "Compliance", capability: "Auditing", keywords: [
    "audit", "auditing", "internal audit", "compliance audit", "external audit", "audit trail",
    "financial audit", "audit management"
  ]},

  // CRO — Risk
  { domain: "Risk", capability: "Enterprise Risk Management", keywords: [
    "risk management", "enterprise risk", "risk framework", "ERM", "risk assessment",
    "risk register", "risk appetite", "risk tolerance"
  ]},
  { domain: "Risk", capability: "Threat Assessment", keywords: [
    "threat", "threat assessment", "risk identification", "vulnerability assessment", "hazard",
    "threat landscape", "risk analysis", "exposure analysis"
  ]},
  { domain: "Risk", capability: "Mitigation Strategies", keywords: [
    "mitigation", "risk mitigation", "contingency", "risk response", "risk treatment",
    "countermeasure", "safeguard", "preventive measure"
  ]},
  { domain: "Risk", capability: "Business Continuity", keywords: [
    "business continuity", "disaster recovery", "resilience", "BCP", "continuity planning",
    "crisis management", "emergency planning", "failover"
  ]},

  // CISO — Security
  { domain: "Security", capability: "Cybersecurity", keywords: [
    "cybersecurity", "cyber security", "information security", "infosec", "security breach",
    "hacking", "malware", "ransomware", "phishing", "cyber attack", "cyber threat"
  ]},
  { domain: "Security", capability: "Data Privacy", keywords: [
    "data privacy", "privacy", "data protection", "GDPR", "personal data", "PII",
    "consent management", "data subject", "privacy policy", "data breach"
  ]},
  { domain: "Security", capability: "IT Security", keywords: [
    "IT security", "network security", "systems security", "endpoint security", "firewall",
    "intrusion detection", "access control", "identity management", "IAM"
  ]},
  { domain: "Security", capability: "Vulnerability Management", keywords: [
    "vulnerability", "patch management", "security scanning", "penetration testing", "pen test",
    "CVE", "security vulnerability", "exploit"
  ]},
  { domain: "Security", capability: "Compliance (IT)", keywords: [
    "SOC2", "ISO27001", "IT compliance", "security compliance", "security certification",
    "security standard", "security framework", "NIST"
  ]},

  // CDO — Data
  { domain: "Data", capability: "Data Strategy", keywords: [
    "data strategy", "data planning", "data architecture", "data platform", "data ecosystem",
    "data infrastructure", "data lake", "data warehouse", "data pipeline"
  ]},
  { domain: "Data", capability: "Analytics", keywords: [
    "analytics", "data analytics", "business analytics", "advanced analytics", "data analysis",
    "statistical analysis", "predictive analytics", "descriptive analytics"
  ]},
  { domain: "Data", capability: "Machine Learning", keywords: [
    "machine learning", "ML", "artificial intelligence", "AI", "deep learning", "neural network",
    "predictive model", "data science", "NLP", "computer vision", "LLM"
  ]},
  { domain: "Data", capability: "Data Governance", keywords: [
    "data governance", "data quality", "data stewardship", "data policy", "data management",
    "data catalog", "metadata management", "data lineage"
  ]},
  { domain: "Data", capability: "Business Intelligence", keywords: [
    "business intelligence", "BI", "reporting", "dashboards", "data visualization",
    "self-service analytics", "KPI dashboard", "executive dashboard", "metrics"
  ]},

  // CHRO — Human Resources
  { domain: "Human Resources", capability: "Talent Acquisition", keywords: [
    "talent", "hiring", "recruiting", "recruitment", "staffing", "talent acquisition",
    "job posting", "candidate", "workforce planning", "talent pipeline"
  ]},
  { domain: "Human Resources", capability: "Change Management", keywords: [
    "change management", "organizational change", "transformation management", "change leadership",
    "adoption", "transition", "restructuring", "reorganization"
  ]},
  { domain: "Human Resources", capability: "Organizational Structure", keywords: [
    "organizational structure", "org design", "reporting lines", "hierarchy", "team structure",
    "departmental structure", "matrix organization", "flat organization"
  ]},
  { domain: "Human Resources", capability: "Employee Retention", keywords: [
    "employee retention", "attrition", "turnover", "employee engagement", "talent retention",
    "employee satisfaction", "employee morale", "work-life balance"
  ]},
  { domain: "Human Resources", capability: "Corporate Culture", keywords: [
    "culture", "corporate culture", "workplace culture", "organizational culture", "cultural transformation",
    "company values", "employee culture", "diversity", "inclusion", "DEI"
  ]},

  // CMO_MED — Medical
  { domain: "Healthcare", capability: "Clinical Operations", keywords: [
    "clinical", "clinical operations", "medical operations", "clinical governance", "hospital",
    "healthcare facility", "clinical trial", "medical procedure"
  ]},
  { domain: "Healthcare", capability: "Patient Care", keywords: [
    "patient", "patient care", "patient experience", "patient outcome", "care delivery",
    "healthcare quality", "treatment", "diagnosis", "medical care"
  ]},
  { domain: "Healthcare", capability: "Healthcare Regulations", keywords: [
    "healthcare regulation", "health regulation", "HIPAA", "healthcare compliance", "medical compliance",
    "FDA", "pharmaceutical regulation", "clinical regulation"
  ]},
  { domain: "Healthcare", capability: "Medical Quality Assurance", keywords: [
    "medical quality", "patient safety", "clinical quality", "medical standards", "quality assurance",
    "medical audit", "clinical audit", "infection control"
  ]},

  // CSCO — Supply Chain
  { domain: "Supply Chain", capability: "Supply Chain Logistics", keywords: [
    "supply chain logistics", "transportation", "freight", "shipping", "distribution network",
    "last mile", "delivery logistics", "fleet management"
  ]},
  { domain: "Supply Chain", capability: "Vendor Management", keywords: [
    "vendor", "vendor management", "supplier management", "vendor relations", "third-party",
    "outsourcing", "contractor", "vendor evaluation", "supplier performance"
  ]},
  { domain: "Supply Chain", capability: "Procurement", keywords: [
    "procurement", "purchasing", "sourcing", "strategic sourcing", "procurement operations",
    "tender", "RFP", "request for proposal", "bidding"
  ]},
  { domain: "Supply Chain", capability: "Inventory Optimization", keywords: [
    "inventory", "inventory management", "stock", "warehousing", "demand planning",
    "inventory control", "stock management", "replenishment"
  ]},
  { domain: "Supply Chain", capability: "Distribution", keywords: [
    "distribution", "warehousing", "fulfillment", "order fulfillment", "distribution center",
    "warehouse management", "pick and pack"
  ]},

  // CCustoO — Customer
  { domain: "Customer", capability: "Customer Satisfaction", keywords: [
    "customer satisfaction", "CSAT", "customer happiness", "client satisfaction", "satisfaction score",
    "customer feedback", "NPS", "net promoter"
  ]},
  { domain: "Customer", capability: "Customer Support", keywords: [
    "customer support", "support", "help desk", "technical support", "customer service",
    "service desk", "support ticket", "SLA", "call center", "contact center"
  ]},
  { domain: "Customer", capability: "Customer Success", keywords: [
    "customer success", "client success", "account management", "customer onboarding",
    "customer health", "customer lifecycle", "renewal", "upsell"
  ]},
  { domain: "Customer", capability: "Client Relationship Management", keywords: [
    "CRM", "client relationship", "relationship management", "client engagement",
    "customer relationship", "account management", "client management"
  ]},
];

// --- Business Capability Extractor ---

export class BusinessCapabilityExtractor {

  /**
   * Deterministically extracts business capabilities from the problem statement
   * and grounding context. Zero LLM dependency — pure text analysis.
   * Same input always produces the same output.
   */
  public static extract(problemStatement: string, groundingContext: string): BusinessCapabilityProfile {
    const combinedText = `${problemStatement}\n${groundingContext}`.toLowerCase();

    const capabilityMap = new Map<string, DetectedCapability>();

    for (const signal of DOMAIN_SIGNALS) {
      const matchedKeywords: string[] = [];

      for (const keyword of signal.keywords) {
        if (combinedText.includes(keyword.toLowerCase())) {
          matchedKeywords.push(keyword);
        }
      }

      if (matchedKeywords.length > 0) {
        const existing = capabilityMap.get(signal.capability);
        if (existing) {
          // Merge evidence
          const allEvidence = [...new Set([...existing.evidence, ...matchedKeywords])];
          existing.evidence = allEvidence;
          if (allEvidence.length >= 2) {
            existing.confidence = 'high';
          }
        } else {
          capabilityMap.set(signal.capability, {
            capability: signal.capability,
            domain: signal.domain,
            evidence: matchedKeywords,
            confidence: matchedKeywords.length >= 2 ? 'high' : 'medium'
          });
        }
      }
    }

    // Convert to sorted array for deterministic ordering
    const detectedCapabilities = Array.from(capabilityMap.values())
      .sort((a, b) => a.capability.localeCompare(b.capability));

    // Map capabilities to eligible executives using the registry
    const eligibleRoles = new Set<string>();
    for (const detected of detectedCapabilities) {
      const match = ExecutiveRegistry.findExecutiveForCapability(detected.capability);
      if (match) {
        eligibleRoles.add(match.role.role);
      }
    }

    // Sort eligible executives by the registry's canonical order
    const executiveOrder = ExecutiveRegistry.getExecutiveOrder();
    const eligibleExecutives = Array.from(eligibleRoles).sort((a, b) => {
      const aIdx = executiveOrder.indexOf(a);
      const bIdx = executiveOrder.indexOf(b);
      return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
    });

    // Generate deterministic fingerprint
    const fingerprintInput = detectedCapabilities.map(c => c.capability).join('|');
    const capabilityFingerprint = createHash('sha256').update(fingerprintInput).digest('hex').substring(0, 16);

    return {
      detectedCapabilities,
      eligibleExecutives,
      capabilityFingerprint
    };
  }
}
