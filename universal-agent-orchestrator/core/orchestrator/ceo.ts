import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { WorkflowTemplate } from "../workflows";
import { capabilityRegistry } from "../../registry/capabilities";
import { db } from "../../storage/db";
import { goals, projects, missions, agents, messages, tasks } from "../../storage/schema";
import { eq } from "drizzle-orm";
import { llmFactory } from "../../llm";
import { getCSuiteRole } from "../../registry/agents/csuite";
import { agentService } from "../../registry/agents";

export class CEOAgent {
  async planGoal(goalDescription: string, projectId?: string, missionId?: string, existingGoalId?: string): Promise<WorkflowTemplate> {
    const goalId = existingGoalId || randomUUID();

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

      // 1. Create Goal record only if it's new
      if (!existingGoalId) {
        await db.insert(goals).values({
          id: goalId,
          projectId: projectId || null,
          description: goalDescription,
          status: 'pending',
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }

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

      const ceoId = ceoRecord?.id || "ceo-default-id";

      // 2. Persist USER -> CEO Message
      await db.insert(messages).values({
        id: randomUUID(),
        projectId: projectId || null,
        goalId: goalId,
        agentId: ceoId,
        sender: "USER",
        recipient: "CEO",
        role: "user",
        content: goalDescription,
        createdAt: new Date()
      });

      const plan = await provider.analyzeGoal(projectContext, missionContext, goalDescription, apiKey);
      
      // 3. Persist CEO -> USER Message
      const ceoAnalysisText = `I've analyzed the request against the project mission.\n\nAnalysis: ${plan.analysis}\n\nSelected Executives:\n${plan.agentRecommendations.filter(r => r.classification !== 'NOT_REQUIRED').map(r => `- ${r.agentRole}: ${r.reason}`).join('\n')}`;
      await db.insert(messages).values({
        id: randomUUID(),
        projectId: projectId || null,
        goalId: goalId,
        agentId: ceoId,
        sender: "CEO",
        recipient: "USER",
        role: "assistant",
        content: ceoAnalysisText,
        createdAt: new Date()
      });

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
      
      // Provision C-Suite agents
      for (const roleStr of plan.selectedAgents || []) {
        const recommendation = (plan.agentRecommendations || []).find(r => r.agentRole === roleStr);
        const execReason = recommendation ? recommendation.reason : "Selected by CEO orchestrator.";
        const csuiteDef = getCSuiteRole(roleStr);
        
        if (!csuiteDef) {
          console.error(`[VALIDATION] CEO selected invalid agent role: ${roleStr}. Rejecting assignment.`);
          continue;
        }

        const finalRole = csuiteDef.role;
        const finalDef = csuiteDef;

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
            adapterType: "nvidia",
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

      // Create role to Task mapping
      const roleToTaskId = new Map<string, string>();
      for (const task of plan.tasks || []) {
        const csuiteDef = getCSuiteRole(task.assignedAgent);
        if (!csuiteDef) continue;
        const finalRole = csuiteDef.role;
        roleToTaskId.set(finalRole, task.id);
      }

      // Process dependencies
      if (plan.dependencies && Array.isArray(plan.dependencies)) {
        for (const dep of plan.dependencies) {
          const fromRole = getCSuiteRole(dep.from)?.role || dep.from;
          const toRole = getCSuiteRole(dep.to)?.role || dep.to;
          
          const fromTaskId = roleToTaskId.get(fromRole);
          const toTaskId = roleToTaskId.get(toRole);
          
          if (fromTaskId && toTaskId) {
            // Find the "to" task and add the "from" task to its dependencies array
            const toTask = plan.tasks.find((t: any) => t.id === toTaskId);
            if (toTask) {
              if (!toTask.dependencies) toTask.dependencies = [];
              if (!toTask.dependencies.includes(fromTaskId)) {
                toTask.dependencies.push(fromTaskId);
              }
            }
          }
        }
      }

      // Process flat tasks array
      for (const task of plan.tasks || []) {
        const csuiteDef = getCSuiteRole(task.assignedAgent);
        if (!csuiteDef) {
          console.error(`[VALIDATION] Skipping task creation for invalid agent: ${task.assignedAgent}`);
          continue;
        }
        const finalRole = csuiteDef.role;
        
        const agentId = provisionedAgents.get(finalRole) || ceoId;
        const taskId = task.id || randomUUID();
        
        await db.insert(tasks).values({
          id: taskId,
          projectId: projectId || null,
          goalId: goalId,
          title: task.title,
          description: task.description || "",
          assigneeAgentId: agentId,
          dependencies: JSON.stringify(task.dependencies || []),
          requiredCapabilities: JSON.stringify(task.requiredCapabilities || []),
          status: 'pending',
          createdAt: new Date(),
          updatedAt: new Date()
        });
        
        allTasks.push({
          ...task,
          id: taskId,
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
              description: `Dynamically identified capability: ${capName}`,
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
