import { ClaudeAdapter as MockAdapter, ClaudeAgentRuntime as MockRuntime } from "./mock";
import { RealClaudeAdapter, RealClaudeAgentRuntime } from "./real";

// If we have an API key, use the Real implementation.
// Otherwise, fall back to the Development Mock to prevent crashes.
const useReal = !!process.env.ANTHROPIC_API_KEY;

if (useReal) {
    console.log("[ClaudeAdapter] 🚀 Initializing REAL Claude Adapter via Anthropic SDK.");
} else {
    console.log("[ClaudeAdapter] ⚠️ ANTHROPIC_API_KEY not found. Using MOCK Development Adapter.");
}

export const ClaudeAdapter = useReal ? RealClaudeAdapter : MockAdapter;
export const ClaudeAgentRuntime = useReal ? RealClaudeAgentRuntime : MockRuntime;
