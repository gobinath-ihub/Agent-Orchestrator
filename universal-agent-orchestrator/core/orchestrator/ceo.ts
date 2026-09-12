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
import { OrchestrationError } from "./errors";

// Lock removed, relying on DB state in API

function getWords(text: string): Set<string> {
  const normalized = (text || "").toLowerCase().replace(/[^\w\s]/g, "");
  const words = normalized.split(/\s+/).filter(w => w.length > 2 && !['and', 'the', 'for', 'with', 'this', 'that', 'from'].includes(w));
  return new Set(words);
}

function computeSimilarity(textA: string, textB: string): number {
  const setA = getWords(textA);
  const setB = getWords(textB);
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;
  
  let intersection = 0;
  for (const word of setA) {
    if (setB.has(word)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return intersection / union;
}

export class CEOAgent {
  async planGoal(goalDescription: string, projectId?: string, missionId?: string, existingGoalId?: string): Promise<WorkflowTemplate> {
    const goalId = existingGoalId || randomUUID();
    const requestId = `req_${randomUUID().split('-')[0]}`;
    const orchestrationId = `orch_${randomUUID().split('-')[0]}`;
    console.log(`[CEO] Orchestrating goal ${goalId}. [REQUEST] ${requestId} [ORCHESTRATION] ${orchestrationId}`);

    try {
      if (!goalDescription || !goalDescription.trim()) {
        throw new OrchestrationError("Goal description cannot be empty.", "ORCHESTRATION_FAILED", false, requestId, orchestrationId);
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
        throw new OrchestrationError("NVIDIA_API_KEY is missing. Please configure it in the Agents tab or environment variables.", "LLM_AUTHENTICATION_ERROR", false, requestId, orchestrationId);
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
      const ceoAnalysisText = `I've analyzed the request against the project mission.\n\nAnalysis: ${plan.analysis?.summary || "Complete"}\n\nSelected C-Suite Leaders:\n${(plan.cSuiteLeaders || []).map(a => `- ${a.role} (${a.name}): ${a.reasoning}`).join('\n')}`;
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
        payload: { goalId, recommendations: (plan.cSuiteLeaders || []).map(a => ({ agentRole: a.role, reason: a.reasoning })) }
      });

      await eventEngine.publish({
        type: "C_SUITE_SELECTED",
        payload: { goalId, selected: (plan.cSuiteLeaders || []).map(a => a.role) }
      });

      const allTasks: any[] = [];
      const executivesList: any[] = [];
      const provisionedAgents = new Map<string, string>(); // role to ID
      
      // Heuristic validation: filter out meta-agents if the user's actual goal isn't about orchestration
      const isOrchestrationGoal = /orchestration framework|agent orchestration|multi-agent platform|workflow engine|agent workflow/i.test(goalDescription);
      
      const existingAgents = await agentService.listAgents();

      // Process C-Suite leaders and their nested specialists
      for (const leader of plan.cSuiteLeaders || []) {
        const finalRole = leader.role;

        // Provision C-Suite Leader
        let leaderId = "";
        const existingInProject = existingAgents.find((a: any) => a.projectId === projectId && a.role === finalRole);

        if (existingInProject) {
          leaderId = existingInProject.id;
        } else {
          const newAgent = await agentService.createAgent({
            projectId: projectId || undefined,
            name: leader.name,
            role: finalRole,
            type: "orchestrator",
            isDefault: false,
            adapterType: "nvidia",
            status: "ready",
            reportsTo: ceoId, // C-Suite reports to CEO
            systemInstructions: leader.systemPrompt || `You are the ${leader.role} responsible for: ${leader.reasoning}`,
            capabilities: leader.capabilities && leader.capabilities.length > 0 ? leader.capabilities : ["leadership", "domain_strategy"]
          });
          leaderId = newAgent.id;
        }
        
        provisionedAgents.set(finalRole, leaderId);
        
        executivesList.push({
          name: leader.name,
          role: finalRole,
          capabilities: leader.capabilities && leader.capabilities.length > 0 ? leader.capabilities : ["leadership", "domain_strategy"],
          reason: leader.reasoning,
          id: leaderId
        });



      // Fetch existing tasks to prevent duplication and overlapping
      const existingTasks = await db.select().from(tasks).where(eq(tasks.goalId, goalId)).all();
      
      // Process tasks for C-Suite leaders
      for (const leader of plan.cSuiteLeaders || []) {
        const agentId = provisionedAgents.get(leader.role) || ceoId;
        
        for (const task of leader.tasks || []) {
          // Check for exact existing ID or semantic overlap
          const proposedSig = `${task.title} ${task.description || ""}`;
          
          let matchedExistingTask = null;
          
          for (const existing of existingTasks) {
            // First check if assigned agent matches (to scope the similarity check)
            if (existing.assigneeAgentId !== agentId) continue;
            
            const existingSig = `${existing.title} ${existing.description || ""}`;
            const similarity = computeSimilarity(proposedSig, existingSig);
            
            // Threshold for semantic overlap
            if (similarity > 0.6) {
              matchedExistingTask = existing;
              break;
            }
          }
          
          let finalTaskId = "";
          
          if (matchedExistingTask) {
             console.log(`[VALIDATION] Reusing existing task '${matchedExistingTask.title}' instead of creating duplicate '${task.title}'`);
             finalTaskId = matchedExistingTask.id;
             
             // Update dependencies if needed (merge them)
             const existingDeps = JSON.parse(matchedExistingTask.dependencies || "[]");
             const newDeps = [...new Set([...existingDeps, ...(task.dependencies || [])])];
             
             await db.update(tasks)
               .set({ dependencies: JSON.stringify(newDeps), updatedAt: new Date() })
               .where(eq(tasks.id, finalTaskId));
               
             allTasks.push({
               ...task, // use the new generated metadata
               id: finalTaskId,
               assignedAgent: leader.role,
               assigneeAgentId: agentId,
               priority: leader.priority || "required",
               expectedOutput: "Complete the defined objective.",
               status: matchedExistingTask.status // Preserve existing status
             });
             
          } else {
             finalTaskId = randomUUID();
             
             await db.insert(tasks).values({
               id: finalTaskId,
               projectId: projectId || null,
               goalId: goalId,
               title: task.title,
               description: task.description || "",
               assigneeAgentId: agentId,
               dependencies: JSON.stringify(task.dependencies || []),
               requiredCapabilities: JSON.stringify(leader.capabilities || []),
               status: 'pending',
               createdAt: new Date(),
               updatedAt: new Date()
             });
             
             allTasks.push({
               ...task,
               id: finalTaskId,
               assignedAgent: leader.role,
               assigneeAgentId: agentId,
               priority: leader.priority || "required",
               expectedOutput: "Complete the defined objective."
             });
             
             // Add to existingTasks to prevent duplicates *within* the same generation run
             existingTasks.push({
               id: finalTaskId,
               projectId: projectId || null,
               goalId: goalId,
               workflowId: null,
               parentId: null,
               title: task.title,
               description: task.description || "",
               status: "pending",
               assigneeAgentId: agentId,
               requiredCapabilities: JSON.stringify(leader.capabilities || []),
               dependencies: JSON.stringify(task.dependencies || []),
               createdAt: new Date(),
               updatedAt: new Date(),
               startedAt: null,
               completedAt: null
             });
          }
          
          // Register capabilities if any
          for (const capName of (leader.capabilities || [])) {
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

      await eventEngine.publish({
        type: "PLAN_CREATED",
        payload: { goalId, tasks: allTasks }
      });

      return {
        projectId,
        goalId,
        agents: executivesList, // Pass dynamic agents list to UI
        tasks: allTasks,
        requiredCapabilities: executivesList.flatMap((e: any) => e.capabilities)
      };

    } catch (err: any) {
      if (err instanceof OrchestrationError) {
        if (!err.requestId) err.requestId = requestId;
        if (!err.orchestrationId) err.orchestrationId = orchestrationId;
      }
      
      console.error(`[ORCHESTRATION] Failed. [REQUEST] ${requestId} [ORCHESTRATION] ${orchestrationId}`, err.message);
      
      await eventEngine.publish({
        type: "ORCHESTRATION_FAILED",
        payload: { goalId, error: err.message || "Unknown orchestration error" }
      });
      
      if (!(err instanceof OrchestrationError)) {
        throw new OrchestrationError(err.message || "Unknown orchestration error", "INTERNAL_SERVER_ERROR", false, requestId, orchestrationId);
      }
      throw err;
    }
  }
}

export const ceoAgent = new CEOAgent();
