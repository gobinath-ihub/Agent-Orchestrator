export type SourceType = 
  | "ORIGINAL_PROBLEM" 
  | "USER_PROVIDED_CONTEXT" 
  | "AI_INFERENCE" 
  | "EXECUTIVE_ANALYSIS" 
  | "EXTERNAL_KNOWLEDGE"
  | "EXECUTIVE_FINDING"
  | "EXECUTIVE_DEPENDENCY";

export interface ProvenanceItem {
  statement: string;
  sourceType: SourceType;
  classification?: string; // e.g., "TEST_ASSUMPTION"
}

export interface ClarificationItem {
    questionId: string;
    question: string;
    answer: string | null;
    status: 'ANSWERED' | 'UNKNOWN';
    sourceType: SourceType;
    classification?: string;
}

export interface GroundingContext {
  explicitFacts: ProvenanceItem[];
  userProvidedContext?: ProvenanceItem[];
  reasonableInferences: ProvenanceItem[];
  missingInformation: ProvenanceItem[];
  scopeBoundaries: ProvenanceItem[];
}
