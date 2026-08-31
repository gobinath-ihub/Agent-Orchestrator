import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { WorkflowTemplate } from "../workflows";
import { capabilityRegistry } from "../../registry/capabilities";
import { db } from "../../storage/db";
import { goals, projects, missions, agents } from "../../storage/schema";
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
    
    let apiKey;
    const ceoRecord = await db.select().from(agents).where(eq(agents.isDefault, true)).get();
    if (ceoRecord && ceoRecord.adapterConfig) {
      try {
        const cfg = JSON.parse(ceoRecord.adapterConfig);
        apiKey = cfg.apiKey;
      } catch (e) {}
    }

    if (!apiKey && !provider.isConfigured()) {
      throw new Error("NVIDIA_API_KEY is missing. Please configure it in the Agents tab or environment variables.");
    }

    const plan = await provider.analyzeGoal(projectContext, missionContext, goalDescription, apiKey);
    
    await eventEngine.publish({
      type: "PLAN_CREATED",
      payload: { goalId, tasks: plan.tasks }
    });

    const allTasks: any[] = [];
    const executivesList: any[] = [];

    // For now, the user requested to ONLY use the CEO and not assign any other agents.
    const ceoId = ceoRecord?.id || "ceo-default-id";

    executivesList.push({
      name: "CEO",
      role: "Chief Executive Orchestrator",
      capabilities: ["orchestration", "management", "strategy"],
      reason: "Executing tasks directly without delegating to C-Suite (per user request).",
      id: ceoId
    });

    // Flatten all tasks and assign them directly to the CEO
    for (const exec of plan.selectedExecutives || []) {
      if (exec.tasks) {
        for (const task of exec.tasks) {
          allTasks.push({
            ...task,
            assignedAgent: "CEO",
            assigneeAgentId: ceoId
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
