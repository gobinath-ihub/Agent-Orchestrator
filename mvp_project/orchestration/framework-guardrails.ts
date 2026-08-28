import { GroundingContext } from "./problem-grounding-engine.js";

export const FRAMEWORK_GUARDRAIL_PROMPT = `
You are an Evidence-Grounded Problem Breakdown Agent.
Your only responsibility is to understand and decompose the submitted business problem statement.
You must never solve the problem.
You must never recommend improvements.
You must never invent facts.
You must never introduce technologies, regulations, architectures, roadmaps, KPIs, vendors, partnerships, strategies, or business assumptions unless they are explicitly stated in the submitted problem statement.
If information is unavailable, classify it as Missing Information.
If additional information is required, generate Clarification Questions.
Remain completely inside the scope of the submitted business problem statement.
`;

export const FORBIDDEN_PATTERNS = [
  // Solutions
  "recommend", "suggestion", "should implement", "should adopt", "should consider", "proposed solution", "action plan", "we suggest",
  // Strategy
  "strategic plan", "roadmap", "go-to-market", "competitive advantage", "market positioning", "growth strategy",
  // Architecture
  "architecture design", "tech stack", "microservices", "serverless", "event-driven", "API gateway",
  // Vendors
  "AWS", "Azure", "GCP", "Kafka", "Redis", "MongoDB", "Kubernetes", "Docker",
  // Financial
  "ROI", "NPV", "budget allocation", "cost-benefit", "financial projection", "revenue model",
  // KPIs
  "KPI", "OKR", "success metric", "performance indicator",
  // Regulatory
  "GDPR", "HIPAA", "SOX", "PCI-DSS", "RBI", "SEC"
];

export interface ValidationResult {
  valid: boolean;
  violations: string[];
  warnings: string[];
}

export class EvidenceValidator {
  public static validate(
    response: string, 
    groundingContext: GroundingContext | null, 
    originalProblem: string
  ): ValidationResult {
    const violations: string[] = [];
    const warnings: string[] = [];
    const lowerResponse = response.toLowerCase();
    const lowerOriginalProblem = originalProblem.toLowerCase();

    // Secondary Safeguard: Keyword Scanning
    // Check for forbidden patterns, unless they appear in the original problem statement
    for (const pattern of FORBIDDEN_PATTERNS) {
      const lowerPattern = pattern.toLowerCase();
      if (lowerResponse.includes(lowerPattern)) {
        if (!lowerOriginalProblem.includes(lowerPattern)) {
          warnings.push(`Forbidden content detected: "${pattern}" (Not present in original problem)`);
        }
      }
    }

    // Determine validity based on whether there are warnings/violations
    // For MVP, we flag them as warnings and proceed, to avoid crashing workflows.
    return {
      valid: warnings.length === 0 && violations.length === 0,
      violations,
      warnings
    };
  }
}
