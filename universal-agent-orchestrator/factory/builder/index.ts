import { agentService } from "../../registry/agents";
import { capabilityRegistry } from "../../registry/capabilities";

export class DynamicAgentFactory {
  /**
   * Generates a new agent when the Router cannot find a suitable one.
   * In a real implementation, this would call an LLM (e.g. via an adapter)
   * to generate the agent's name, role, and system instructions based on the missing capabilities.
   */
  async createAgentForCapabilities(requiredCapabilities: string[], taskDescription: string) {
    // 1. Fetch full capability definitions
    const capabilities = [];
    for (const capName of requiredCapabilities) {
      const cap = await capabilityRegistry.getCapability(capName);
      if (cap) capabilities.push(cap);
    }

    // 2. [Simulated] Call LLM to generate Agent Specification
    const generatedRole = `${requiredCapabilities.join("_")}_Specialist`;
    const generatedName = `Agent_${generatedRole}_${Math.floor(Math.random() * 1000)}`;
    const systemInstructions = `You are a specialized agent designed to handle tasks requiring: ${requiredCapabilities.join(", ")}. Task context: ${taskDescription}`;

    // 3. Register the new agent
    const newAgent = await agentService.createAgent({
      name: generatedName,
      role: generatedRole,
      adapterType: "claude", // Defaulting to Claude as a reference
      systemInstructions,
      capabilities: requiredCapabilities,
    });

    return newAgent;
  }
}

export const dynamicAgentFactory = new DynamicAgentFactory();
