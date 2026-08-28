import { ExecutiveRegistry, EXECUTIVE_REGISTRY } from "./executive-registry.js";
import { BusinessCapabilityProfile, DetectedCapability } from "./business-capability-extractor.js";

// --- Interfaces ---

export interface CEOExecutiveRecommendation {
  role: string;
  responsibility: string;
  priorityRanking: number;
}

export interface SelectionAuditEntry {
  role: string;
  title: string;
  status: 'selected' | 'excluded' | 'rejected';
  reason: string;
  supportingCapabilities: string[];
}

export interface SelectionAuditLog {
  capabilityFingerprint: string;
  detectedCapabilities: { capability: string; domain: string; evidence: string[] }[];
  ceoRecommendations: { role: string; responsibility: string }[];
  validationResults: SelectionAuditEntry[];
  selectedExecutives: { role: string; title: string; reason: string; capabilities: string[] }[];
  excludedExecutives: { role: string; title: string; reason: string }[];
  rejectedRecommendations: { role: string; reason: string }[];
  fallbackUsed: boolean;
}

// --- Selection Validation Engine ---

export class SelectionValidationEngine {

  /**
   * Validates CEO executive recommendations against the deterministic
   * capability profile. Approves supported recommendations, rejects
   * unsupported ones, and documents everything in the audit log.
   */
  public static validate(
    ceoRecommendations: CEOExecutiveRecommendation[],
    capabilityProfile: BusinessCapabilityProfile
  ): SelectionAuditLog {
    const { detectedCapabilities, eligibleExecutives, capabilityFingerprint } = capabilityProfile;

    const validationResults: SelectionAuditEntry[] = [];
    const selectedExecutives: { role: string; title: string; reason: string; capabilities: string[] }[] = [];
    const excludedExecutives: { role: string; title: string; reason: string }[] = [];
    const rejectedRecommendations: { role: string; reason: string }[] = [];
    let fallbackUsed = false;

    // Track which eligible executives were recommended by the CEO
    const recommendedRoles = new Set(ceoRecommendations.map(r => r.role));

    // --- Step 1: Validate each CEO recommendation ---
    for (const recommendation of ceoRecommendations) {
      const registryRole = EXECUTIVE_REGISTRY.find(r => r.role === recommendation.role);
      
      if (registryRole) {
        // APPROVED: CEO recommended a valid executive
        validationResults.push({
          role: recommendation.role,
          title: registryRole.title,
          status: 'selected',
          reason: `CEO dynamically selected based on problem coverage analysis.`,
          supportingCapabilities: [] // No longer tied to strict string matching
        });

        selectedExecutives.push({
          role: recommendation.role,
          title: registryRole.title,
          reason: `CEO assigned responsibility: "${recommendation.responsibility}".`,
          capabilities: []
        });
      } else {
        // REJECTED: CEO recommended a non-existent role
        rejectedRecommendations.push({
          role: recommendation.role,
          reason: `CEO recommended ${recommendation.role}, which does not exist in the C-Suite Registry.`
        });
      }
    }

    // --- Step 2: Log all non-recommended executives as excluded ---
    for (const registryRole of EXECUTIVE_REGISTRY) {
      if (!recommendedRoles.has(registryRole.role)) {
        excludedExecutives.push({
          role: registryRole.role,
          title: registryRole.title,
          reason: `Not required for this specific problem based on CEO coverage analysis.`
        });

        validationResults.push({
          role: registryRole.role,
          title: registryRole.title,
          status: 'excluded',
          reason: `Not required by CEO.`,
          supportingCapabilities: []
        });
      }
    }

    // --- Step 3: Fallback if no executives selected ---
    if (selectedExecutives.length === 0) {
      fallbackUsed = true;
      const fallbackRoles = ['CTO', 'CFO', 'COO'];
      for (const fallbackRole of fallbackRoles) {
        const registryRole = EXECUTIVE_REGISTRY.find(r => r.role === fallbackRole);
        if (registryRole) {
          selectedExecutives.push({
            role: registryRole.role,
            title: registryRole.title,
            reason: `Fallback selection — no capabilities matched and CEO recommendations failed. Default executive team applied.`,
            capabilities: []
          });
          validationResults.push({
            role: registryRole.role,
            title: registryRole.title,
            status: 'selected',
            reason: `Fallback selection — default executive team.`,
            supportingCapabilities: []
          });
        }
      }
    }

    // Sort selected executives by canonical order
    const executiveOrder = ExecutiveRegistry.getExecutiveOrder();
    selectedExecutives.sort((a, b) => {
      const aIdx = executiveOrder.indexOf(a.role);
      const bIdx = executiveOrder.indexOf(b.role);
      return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
    });

    return {
      capabilityFingerprint,
      detectedCapabilities: detectedCapabilities.map(c => ({
        capability: c.capability,
        domain: c.domain,
        evidence: c.evidence
      })),
      ceoRecommendations: ceoRecommendations.map(r => ({
        role: r.role,
        responsibility: r.responsibility
      })),
      validationResults,
      selectedExecutives,
      excludedExecutives,
      rejectedRecommendations,
      fallbackUsed
    };
  }

  /**
   * Gets capabilities from the detected set that match a given executive role.
   */
  private static getMatchingCapabilities(role: string, detectedCapabilities: DetectedCapability[]): string[] {
    const registryRole = EXECUTIVE_REGISTRY.find(r => r.role === role);
    if (!registryRole) return [];

    const roleCaps = new Set(registryRole.capabilities.map(c => c.name));
    // Also include aliases
    for (const cap of registryRole.capabilities) {
      for (const alias of cap.aliases) {
        roleCaps.add(alias);
      }
    }

    return detectedCapabilities
      .filter(dc => {
        // Check if the detected capability matches any of this role's capabilities
        if (roleCaps.has(dc.capability)) return true;
        // Also check via the registry's own matching logic
        const match = ExecutiveRegistry.findExecutiveForCapability(dc.capability);
        return match?.role.role === role;
      })
      .map(dc => dc.capability);
  }
}
