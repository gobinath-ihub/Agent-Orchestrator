import { ExecutiveRegistry } from "./executive-registry.js";
import { CEOAgent, CEORecommendationOutput } from "../agents/ceo-agent.js";
import { BusinessCapabilityExtractor, BusinessCapabilityProfile } from "./business-capability-extractor.js";
import { SelectionValidationEngine, SelectionAuditLog, CEOExecutiveRecommendation } from "./selection-validation-engine.js";

// --- Interfaces ---

export interface SelectedExecutive {
  role: string;
  title: string;
  confidenceScore: number;
  reasoning: string;
  triggeringEvidence: string;
  triggeringCapability: string;
  matchType: 'exact' | 'alias';
}

export interface SelectionResult {
  selectedTeam: SelectedExecutive[];
  auditLog: SelectionAuditLog;
  capabilityProfile: BusinessCapabilityProfile;
  ceoRecommendations: CEORecommendationOutput | null;
}

// --- Executive Selection Engine (3-Stage Pipeline) ---

export class ExecutiveSelectionEngine {

  /**
   * Orchestrates the 3-stage deterministic executive selection pipeline:
   *   Stage 1: BusinessCapabilityExtractor (deterministic)
   *   Stage 2: CEOAgent.recommendExecutives (LLM, constrained)
   *   Stage 3: SelectionValidationEngine (deterministic)
   */
  public async selectTeam(problemStatement: string, groundingContext: string): Promise<SelectionResult> {

    // ─── Stage 1: Deterministic Capability Extraction ───
    console.log("\n╔══════════════════════════════════════════════════╗");
    console.log("║  STAGE 1: BUSINESS CAPABILITY EXTRACTION         ║");
    console.log("╚══════════════════════════════════════════════════╝");

    const capabilityProfile = BusinessCapabilityExtractor.extract(problemStatement, groundingContext);

    console.log(`[CAPABILITY EXTRACTION] Fingerprint: ${capabilityProfile.capabilityFingerprint}`);
    console.log(`[CAPABILITY EXTRACTION] Detected ${capabilityProfile.detectedCapabilities.length} capabilities:`);
    for (const cap of capabilityProfile.detectedCapabilities) {
      console.log(`  → ${cap.capability} [${cap.domain}] (${cap.confidence}) — evidence: ${cap.evidence.join(', ')}`);
    }
    console.log(`[CAPABILITY EXTRACTION] Eligible executives: ${capabilityProfile.eligibleExecutives.join(', ')}`);

    // ─── Stage 2: CEO Executive Recommendation ───
    console.log("\n╔══════════════════════════════════════════════════╗");
    console.log("║  STAGE 2: CEO EXECUTIVE RECOMMENDATION           ║");
    console.log("╚══════════════════════════════════════════════════╝");

    let ceoRecommendations: CEORecommendationOutput | null = null;

    try {
      const ceo = new CEOAgent();
      ceoRecommendations = await ceo.recommendExecutives(capabilityProfile, groundingContext, problemStatement);

      console.log(`[CEO RECOMMENDATION] Rationale: ${ceoRecommendations.orchestrationRationale}`);
      console.log(`[CEO RECOMMENDATION] Recommended ${ceoRecommendations.recommendations.length} executives:`);
      for (const rec of ceoRecommendations.recommendations) {
        console.log(`  → ${rec.role} (Priority: ${rec.priorityRanking}) — ${rec.responsibility}`);
      }
    } catch (err) {
      console.error("[CEO RECOMMENDATION] CEO recommendation failed, using capability-driven fallback:", err);
      // Fallback: recommend all eligible executives
      ceoRecommendations = {
        recommendations: capabilityProfile.eligibleExecutives.map((role, idx) => ({
          role,
          responsibility: `Analyze the business problem from the ${role} domain perspective.`,
          priorityRanking: idx + 1
        })),
        orchestrationRationale: "Fallback: CEO recommendation engine encountered an error. All eligible executives included."
      };
    }

    // ─── Stage 3: Deterministic Selection Validation ───
    console.log("\n╔══════════════════════════════════════════════════╗");
    console.log("║  STAGE 3: SELECTION VALIDATION ENGINE            ║");
    console.log("╚══════════════════════════════════════════════════╝");

    const auditLog = SelectionValidationEngine.validate(
      ceoRecommendations.recommendations,
      capabilityProfile
    );

    console.log(`[SELECTION VALIDATION] Capability Fingerprint: ${auditLog.capabilityFingerprint}`);
    console.log(`[SELECTION VALIDATION] Fallback used: ${auditLog.fallbackUsed}`);
    console.log(`[SELECTION VALIDATION] Selected ${auditLog.selectedExecutives.length} executives:`);
    for (const sel of auditLog.selectedExecutives) {
      console.log(`  ✅ ${sel.role} (${sel.title}) — ${sel.reason}`);
    }
    if (auditLog.rejectedRecommendations.length > 0) {
      console.log(`[SELECTION VALIDATION] Rejected ${auditLog.rejectedRecommendations.length} CEO recommendations:`);
      for (const rej of auditLog.rejectedRecommendations) {
        console.log(`  ⚠️ ${rej.role} — ${rej.reason}`);
      }
    }
    console.log(`[SELECTION VALIDATION] Excluded ${auditLog.excludedExecutives.length} executives:`);
    for (const exc of auditLog.excludedExecutives) {
      console.log(` ${exc.role} (${exc.title}) — ${exc.reason}`);
    }

    // ─── Build final team ───
    console.log("\n╔══════════════════════════════════════════════════╗");
    console.log("║  FINAL EXECUTIVE TEAM                            ║");
    console.log("╚══════════════════════════════════════════════════╝");

    const selectedTeam: SelectedExecutive[] = auditLog.selectedExecutives.map(sel => {
      const triggeringCap = sel.capabilities.length > 0 ? sel.capabilities[0] : 'Fallback';
      return {
        role: sel.role,
        title: sel.title,
        confidenceScore: 100,
        reasoning: sel.reason,
        triggeringEvidence: triggeringCap,
        triggeringCapability: triggeringCap,
        matchType: 'exact' as const
      };
    });

    console.log(`[FINAL TEAM] ${selectedTeam.map(e => e.role).join(', ')}`);
    console.log(`[FINAL TEAM] Fingerprint: ${auditLog.capabilityFingerprint}`);

    return {
      selectedTeam,
      auditLog,
      capabilityProfile,
      ceoRecommendations
    };
  }
}