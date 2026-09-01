import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { WorkflowTemplate } from "../workflows";
import { capabilityRegistry } from "../../registry/capabilities";
import { db } from "../../storage/db";
import { goals, projects, missions, agents } from "../../storage/schema";
import { eq } from "drizzle-orm";
import { llmFactory } from "../../llm";
import { getCSuiteRole } from "../../registry/agents/csuite";
import { agentService } from "../../registry/agents";

export class CEOAgent {
  async planGoal(goalDescription: string, projectId?: string, missionId?: string): Promise<WorkflowTemplate> {
    const goalId = randomUUID();

    try {
      if (!goalDescription || !goalDescription.trim()) {
        throw new Error("Goal description cannot be empty.");
      }

      let projectContext = "None";
      let missionContext = "None";

      if (projectId) {
        const proj = await db.select().from(projects).where(eq(projects.id, projectId)).get();
        if (proj) projectContext = proj.name;
      }
      
      if (missionId) {
        const miss = await db.select().from(missions).where(eq(missions.id, missionId)).get();
        if (miss) missionContext = miss.description;
      }

      await eventEngine.publish({
        type: "GOAL_CREATED",
        payload: { goalId, description: goalDescription, projectId, missionId }
      });

      // 1. Create Goal record
      await db.insert(goals).values({
        id: goalId,
        projectId: projectId || null,
        description: goalDescription,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date()
      });

      await eventEngine.publish({
        type: "GOAL_ANALYZED",
        payload: { goalId, status: "Understood objective and constraints" }
      });

      const provider = llmFactory.getProvider("nvidia");
      
      let apiKey;
      const ceoRecord = await db.select().from(agents).where(eq(agents.isDefault, true)).get();
      if (ceoRecord && ceoRecord.adapterConfig) {
        try {
          const cfg = JSON.parse(ceoRecord.adapterConfig);
          apiKey = cfg.apiKey;
        } catch (e) {}
      }

      if (!apiKey && !provider.isConfigured() && provider.name !== "mock") {
        throw new Error("NVIDIA_API_KEY is missing. Please configure it in the Agents tab or environment variables.");
      }

      const plan = await provider.analyzeGoal(projectContext, missionContext, goalDescription, apiKey);
      
      await eventEngine.publish({
        type: "AGENT_RECOMMENDATIONS_GENERATED",
        payload: { goalId, recommendations: plan.agentRecommendations }
      });

      await eventEngine.publish({
        type: "C_SUITE_SELECTED",
        payload: { goalId, selected: plan.selectedAgents }
      });

      await eventEngine.publish({
        type: "PLAN_CREATED",
        payload: { goalId, tasks: plan.tasks }
      });

      const allTasks: any[] = [];
      const executivesList: any[] = [];
      const provisionedAgents = new Map<string, string>(); // role to ID
      
      const ceoId = ceoRecord?.id || "ceo-default-id";

      // Provision C-Suite agents
      for (const roleStr of plan.selectedAgents || []) {
        const recommendation = (plan.agentRecommendations || []).find(r => r.agentRole === roleStr);
        const execReason = recommendation ? recommendation.reason : "Selected by CEO orchestrator.";
        const csuiteDef = getCSuiteRole(roleStr);
        
        // If the LLM returned an invalid role, map to COO as fallback
        const finalRole = csuiteDef ? csuiteDef.role : "COO";
        const finalDef = getCSuiteRole(finalRole)!;

        // Check if we can route to an existing agent in this project with this role
        let agentId = "";
        const existingAgents = await agentService.listAgents();
        const existingInProject = existingAgents.find((a: any) => a.projectId === projectId && a.role === finalDef.name);

        if (existingInProject) {
          agentId = existingInProject.id;
        } else {
          // Create the C-Suite executive for this project
          const newAgent = await agentService.createAgent({
            projectId: projectId || undefined,
            name: finalRole,
            role: finalDef.name,
            type: "executive",
            isDefault: false,
            adapterType: "claude",
            status: "ready",
            systemInstructions: finalDef.description,
            capabilities: finalDef.capabilities
          });
          agentId = newAgent.id;
        }
        
        provisionedAgents.set(finalRole, agentId);
        
        executivesList.push({
          name: finalRole,
          role: finalDef.name,
          capabilities: finalDef.capabilities,
          reason: execReason,
          id: agentId
        });
      }

      // Process flat tasks array
      for (const task of plan.tasks || []) {
        const csuiteDef = getCSuiteRole(task.assignedAgent);
        const finalRole = csuiteDef ? csuiteDef.role : "COO";
        
        const agentId = provisionedAgents.get(finalRole) || ceoId;
        
        allTasks.push({
          ...task,
          assignedAgent: finalRole,
          assigneeAgentId: agentId,
          priority: task.priority || "normal",
          expectedOutput: task.expectedOutput || "Complete the defined objective."
        });
        
        // Register capabilities if any
        for (const capName of (task.requiredCapabilities || [])) {
          const existing = await capabilityRegistry.getCapability(capName);
          if (!existing) {
            await capabilityRegistry.registerCapability({
              name: capName,
              description: \`Dynamically identified capability: \${capName}\`,
              inputSchema: { type: "object", properties: { input: { type: "string" } } }
            });
          }
        }
      }

      return {
        projectId,
        goalId,
        agents: executivesList, // Pass C-Suite executives list to UI
        tasks: allTasks,
        requiredCapabilities: executivesList.flatMap((e: any) => e.capabilities)
      };

    } catch (err: any) {
      console.error("Orchestration failed:", err);
      await eventEngine.publish({
        type: "ORCHESTRATION_FAILED",
        payload: { goalId, error: err.message || "Unknown orchestration error" }
      });
      throw err;
    }
  }
}

export const ceoAgent = new CEOAgent();
