import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { GoalModel, ProjectModel, MissionModel, AgentModel, TaskModel, OrchestrationRunModel } from "../../storage/schema";
import { llmFactory } from "../../llm";
import { agentService } from "../../registry/agents";
import { buildCSuitePrompt } from "./prompts/csuite";

const activeSubOrchestrations = new Set<string>();

export class CSuiteOrchestrator {
  async planSubTasks(goalId: string, projectId: string | undefined, targetAgentId?: string) {
    const apiKey = process.env.NVIDIA_API_KEY_3RD_LAYER;
    const fallbackApiKey = process.env.NVIDIA_API_KEY;
    if (!apiKey && !fallbackApiKey) {
      console.warn("[CSuiteOrchestrator] No NVIDIA API keys configured. Skipping 3rd layer generation.");
      return;
    }

    if (!targetAgentId) return;

    const lockKey = `${goalId}-${targetAgentId}`;
    if (activeSubOrchestrations.has(lockKey)) {
      console.log(`[CSuiteOrchestrator] Orchestration already in progress for agent ${targetAgentId}. Skipping duplicate trigger.`);
      return;
    }

    activeSubOrchestrations.add(lockKey);
    try {
      // 1. Fetch Goal Context
      const goal = await GoalModel.findOne({ id: goalId }).lean();
      
      let projectContext = "Unknown Project";
      let missionContext = "No specific mission provided.";
      if (projectId) {
        const proj = await ProjectModel.findOne({ id: projectId }).lean();
        if (proj) projectContext = proj.name;
        const mission = await MissionModel.findOne({ projectId }).lean();
        if (mission) missionContext = mission.description;
      } else if (goal && goal.projectId) {
        const proj = await ProjectModel.findOne({ id: goal.projectId }).lean();
        if (proj) projectContext = proj.name;
        const mission = await MissionModel.findOne({ projectId: goal.projectId }).lean();
        if (mission) missionContext = mission.description;
        projectId = goal.projectId;
      }

      const orchestrationRun = await OrchestrationRunModel.findOne({ goalId }).lean();
      const ceoObjective = orchestrationRun ? orchestrationRun.status : "Execute project objectives";
      const initialUserTask = goal ? goal.description : "No initial task";

      // 2. Fetch all tasks assigned to THIS C-Suite agent
      const assignedTasks = await TaskModel.find({ goalId, assigneeAgentId: targetAgentId }).lean();
      if (!assignedTasks || assignedTasks.length === 0) return;

      const agent = await AgentModel.findOne({ id: targetAgentId }).lean();
      if (!agent || agent.type !== "CSUITE_AGENT") return;

      // 3. Duplicate Prevention: Check if specialists already exist for this parent
      const existingSpecialists = await AgentModel.find({ reportsTo: targetAgentId, type: "DYNAMIC_AGENT", projectId }).lean();
      if (existingSpecialists && existingSpecialists.length > 0) {
        console.log(`[CSuiteOrchestrator] Specialists already exist for ${agent.name}. Skipping generation.`);
        const orchestrationTask = assignedTasks.find((t: any) => t.type === "ORCHESTRATION_TASK");
        if (orchestrationTask) {
          await TaskModel.updateOne({ id: orchestrationTask.id }, { $set: { status: 'completed', updatedAt: new Date() } });
        }
        return;
      }

      console.log(`[CSUITE] Orchestration task received`);
      console.log(`[CSUITE] Analyzing assigned responsibility`);
      console.log(`[CSUITE] Required capabilities`);

      let parsedCapabilities: string[] = [];
      try {
        parsedCapabilities = Array.isArray(agent.capabilities) ? agent.capabilities : JSON.parse(agent.capabilities || '[]');
      } catch (e) {
        parsedCapabilities = ["execution"];
      }

      const prompt = buildCSuitePrompt(
        agent.role,
        agent.name,
        projectContext,
        missionContext,
        goal ? goal.description : "Execute the provided sub-tasks to achieve the overall project objective.",
        ceoObjective,
        initialUserTask,
        agent.systemInstructions || `Responsibility for ${agent.role}`,
        parsedCapabilities,
        assignedTasks
      );

      const provider = llmFactory.getProvider(agent.adapterType || 'nvidia');
      if (!provider.analyzeSubTasks) return;

      let attempt = 0;
      const maxRetries = 3;
      let subPlan;

      while (attempt <= maxRetries) {
        try {
          const currentKey = (attempt > 0 && fallbackApiKey) ? fallbackApiKey : (apiKey || fallbackApiKey);
          console.log(`[LLM] 3rd-layer NVIDIA provider selected`);
          if (currentKey === apiKey && attempt === 0) {
            console.log(`[LLM] Using NVIDIA_API_KEY_3RD_LAYER`);
          } else {
            console.log(`[LLM] Switching to fallback NVIDIA provider`);
          }

          subPlan = await provider.analyzeSubTasks(prompt, currentKey, {
            projectId,
            goalId,
            agentId: agent.id,
            operation: "CSUITE_SUBTASK_PLANNING"
          });
          break;
        } catch (err: any) {
          attempt++;
          if (attempt > maxRetries) {
            console.log(`[ORCHESTRATION] Sub-Agent generation failed`);
            throw err;
          }
          console.log(`[LLM] 3rd-layer provider unavailable`);
          console.log(`[LLM] Retrying with backoff`);
          await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt) + Math.random() * 1000));
        }
      }

      if (!subPlan) throw new Error("Sub-Agent generation returned no plan");
      
      console.log(`[CSUITE] Sub-Agents generated`);

      const orchestrationTask = assignedTasks.find((t: any) => t.type === "ORCHESTRATION_TASK");
      const parentId = orchestrationTask ? orchestrationTask.id : (assignedTasks.length > 0 ? assignedTasks[0].id : null);
      const activeOrchestrationId = orchestrationRun ? orchestrationRun.id : randomUUID();

      // 4. Provision 3rd Layer Agents
      for (const subAgent of subPlan.dynamicAgents) {
        const normalizedRole = subAgent.role.toLowerCase().replace(/[^a-z0-9]/g, '-');
        const identityKey = `proj:${projectId || 'global'}:parent:${agent.id}:role:${normalizedRole}`;

        console.log(`[SUBAGENT] Checking existing Sub-Agent (identityKey: ${identityKey})`);
        
        const newOrExistingAgent = await agentService.createAgent({
          identityKey,
          projectId: projectId || undefined,
          name: subAgent.name,
          role: subAgent.role,
          type: "DYNAMIC_AGENT",
          isDefault: false,
          adapterType: "nvidia",
          status: "ready",
          reportsTo: agent.id,
          parentAgentId: agent.id,
          systemInstructions: `You are the ${subAgent.role}. Your primary responsibility is to bring your deep domain expertise to the execution of your assigned tasks. You report directly to the ${agent.role}.`,
          capabilities: subAgent.capabilities && Array.isArray(subAgent.capabilities) && subAgent.capabilities.length > 0 ? subAgent.capabilities : ["execution"],
          orchestrationId: activeOrchestrationId,
          responsibility: `Execute ${subAgent.role} responsibilities for ${agent.role}`
        });

        const newAgent = newOrExistingAgent; // Used down below for assigning tasks

        console.log(`[SUBAGENT] Agent created`);

        await eventEngine.publish({
          type: "DYNAMIC_AGENT_CREATED" as any,
          payload: { agentId: newAgent.id, name: newAgent.name, role: newAgent.role, parentId: agent.id }
        });

        // 5. Assign sub-tasks to the new agent
        const now = new Date();
        
        for (const t of subAgent.tasks) {
          const normalizedTitle = t.title.toLowerCase().replace(/[^a-z0-9]/g, '-');
          const taskIdentityKey = `proj:${projectId || 'global'}:agent:${newAgent.id}:type:PROJECT_TASK:title:${normalizedTitle}`;
          
          console.log(`[TASK] Checking existing task (identityKey: ${taskIdentityKey})`);
          
          const existingTask = await TaskModel.findOne({ identityKey: taskIdentityKey }).lean();
          if (existingTask) {
            console.log(`[TASK] Existing task found - reusing`);
            continue;
          }
          
          console.log(`[TASK] Creating new task`);
          const dbTask = await TaskModel.create({
            id: (t as any).id || randomUUID(),
            identityKey: taskIdentityKey,
            projectId: projectId || null,
            goalId: goalId || "unknown-goal",
            orchestrationId: activeOrchestrationId,
            assigneeAgentId: newAgent.id,
            parentTaskId: parentId,
            title: t.title,
            description: t.description,
            type: 'PROJECT_TASK',
            status: 'pending',
            dependencies: JSON.stringify(t.dependencies || []),
            createdAt: now,
            updatedAt: now
          });

          await eventEngine.publish({
            type: "TASK_CREATED",
            payload: JSON.stringify({ taskId: dbTask.id, title: dbTask.title })
          });
          console.log(`[TASK] Sub-Agent task created`);
        }
      }
      
      // Mark orchestration task completed
      if (orchestrationTask) {
        await TaskModel.updateOne({ id: orchestrationTask.id }, { $set: { status: 'completed', updatedAt: new Date() } });
      }

      console.log(`[CSUITE] Orchestration completed`);
    } catch (err) {
      console.error(`[CSuiteOrchestrator] Error generating 3rd layer for ${targetAgentId}:`, err);
    } finally {
      activeSubOrchestrations.delete(lockKey);
    }
  }
}

export const csuiteOrchestrator = new CSuiteOrchestrator();
