import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { WorkflowTemplate } from "../workflows";
import { capabilityRegistry } from "../../registry/capabilities";
import { db } from "../../storage/db";
import { goals, projects, missions } from "../../storage/schema";
import { eq } from "drizzle-orm";
import { dynamicAgentFactory } from "../../factory/builder";
import { agentRouter } from "../../factory/router";
import { llmFactory } from "../../llm";
import { getCSuiteRole } from "../../registry/agents/csuite";
import { agentService } from "../../registry/agents";

export class CEOAgent {
  async planGoal(goalDescription: string, projectId?: string, missionId?: string): Promise<WorkflowTemplate> {
    const goalId = randomUUID();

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
    
    if (!provider.isConfigured()) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure your environment variables to use the NVIDIA LLM Provider.");
    }

    const plan = await provider.analyzeGoal(projectContext, missionContext, goalDescription);
    
    await eventEngine.publish({
      type: "PLAN_CREATED",
      payload: { goalId, tasks: plan.tasks }
    });

    const allTasks: any[] = [];
    const executivesList: any[] = [];

    // Provision C-Suite agents
    const provisionedAgents = new Map<string, string>(); // role to ID
    
    for (const exec of plan.selectedExecutives || []) {
      const csuiteDef = getCSuiteRole(exec.role);
      
      // If the LLM returned an invalid role, map to COO as fallback
      const finalRole = csuiteDef ? csuiteDef.role : "COO";
      const finalDef = getCSuiteRole(finalRole)!;

      // Check if we can route to an existing agent in this project with this role
      // We need to look up by role and project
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
        reason: exec.reason,
        id: agentId
      });

      // Flatten tasks
      if (exec.tasks) {
        for (const task of exec.tasks) {
          allTasks.push({
            ...task,
            assignedAgent: finalRole,
            assigneeAgentId: agentId
          });
          
          // Register capabilities if any
          for (const capName of (task.requiredCapabilities || [])) {
            const existing = await capabilityRegistry.getCapability(capName);
            if (!existing) {
              await capabilityRegistry.registerCapability({
                name: capName,
                description: `Dynamically identified capability: ${capName}`,
                inputSchema: { type: "object", properties: { input: { type: "string" } } }
              });
            }
          }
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
  }


}

export const ceoAgent = new CEOAgent();
