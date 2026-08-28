import { agentService } from "../../registry/agents";

export class AgentRouter {
  /**
   * Matches a task to the best available agent based on capabilities.
   * If no suitable agent is found, returns null.
   */
  async routeTask(requiredCapabilities: string[]): Promise<string | null> {
    const agents = await agentService.listAgents();

    // In a production system, this could use semantic matching or an LLM to evaluate fit.
    // For this reference implementation, we do exact capability matching.
    
    // Find agents that have all required capabilities
    const suitableAgents = agents.filter(agent => {
      // Offline/Terminated agents cannot take work
      if (agent.status === "offline") return false;
      
      const agentCapabilities: string[] = JSON.parse(agent.capabilities || "[]");
      
      // If task requires no specific capabilities, any general agent can do it
      if (requiredCapabilities.length === 0) return true;

      return requiredCapabilities.every(req => agentCapabilities.includes(req));
    });

    if (suitableAgents.length === 0) {
      return null; // No match found, will trigger Dynamic Agent Factory
    }

    // Heuristic: Prefer idle agents, then sort by least busy/budget, etc.
    const idleAgents = suitableAgents.filter(a => a.status === "idle");
    if (idleAgents.length > 0) {
      return idleAgents[0].id;
    }

    // Default to the first suitable one if all are busy
    return suitableAgents[0].id;
  }
}

export const agentRouter = new AgentRouter();
