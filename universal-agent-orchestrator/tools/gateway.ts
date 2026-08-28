import { capabilityRegistry } from "../registry/capabilities";
import { agentService } from "../registry/agents";
import { activityLogService } from "../governance";

export class ToolGateway {
  // A local register of actual runnable functions mapped to capability names
  private toolImplementations: Record<string, (input: any, agentId: string) => Promise<any>> = {};

  registerToolImplementation(capabilityName: string, implementation: (input: any, agentId: string) => Promise<any>) {
    this.toolImplementations[capabilityName] = implementation;
  }

  async executeTool(agentId: string, capabilityName: string, input: any) {
    // 1. Validate Agent Existence
    const agent = await agentService.getAgent(agentId);
    if (!agent) throw new Error("Agent not found");

    // 2. Validate Capability Exists
    const capability = await capabilityRegistry.getCapability(capabilityName);
    if (!capability) throw new Error(`Capability ${capabilityName} is not registered`);

    // 3. Validate Agent Has Permission / Capability
    const agentCapabilities: string[] = JSON.parse(agent.capabilities || "[]");
    if (!agentCapabilities.includes(capabilityName)) {
      throw new Error(`Agent ${agentId} is not authorized to use ${capabilityName}`);
    }

    // 4. Input validation would go here (using capability.inputSchema)

    // 5. Get Implementation
    const implementation = this.toolImplementations[capabilityName];
    if (!implementation) {
      throw new Error(`No implementation registered for capability ${capabilityName}`);
    }

    // 6. Execute & Log
    try {
      const result = await implementation(input, agentId);
      
      await activityLogService.logAction(agentId, `Executed ${capabilityName}`, { input, result });
      
      return result;
    } catch (error: any) {
      await activityLogService.logAction(agentId, `Failed ${capabilityName}`, { input, error: error.message });
      throw error;
    }
  }
}

export const toolGateway = new ToolGateway();
