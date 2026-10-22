import { agentService } from "../registry/agents";
import { taskEngine, CreateTaskOptions } from "../core/tasks";
import { workflowEngine, WorkflowTemplate } from "../core/workflows";
import { agentRouter } from "../factory/router";
import { dynamicAgentFactory } from "../factory/builder";
import { eventEngine } from "../core/execution/events";
import { governanceService } from "../governance";
import { ceoAgent } from "../core/orchestrator/ceo";
import { csuiteOrchestrator } from "../core/orchestrator/csuite_orchestrator";

import { 
  ProjectModel, 
  AgentModel, 
  MissionModel, 
  GoalModel, 
  OrchestrationRunModel, 
  WorkflowModel, 
  TaskModel, 
  ExecutionModel, 
  EventModel, 
  MessageModel,
  TokenUsageModel
} from "../storage/schema";
import { randomUUID } from "crypto";
import * as fs from "fs";
import * as path from "path";

export class OrchestrationAPI {
  // Projects
  async createProject(name: string) {
    const id = randomUUID();
    const now = new Date();
    await ProjectModel.create({ 
      id, 
      name, 
      totalPromptTokens: 0,
      totalCompletionTokens: 0,
      totalTokens: 0,
      createdAt: now, 
      updatedAt: now 
    });

    const existingCeos = await AgentModel.find({ projectId: id, isDefault: true }).lean();

    if (existingCeos.length === 0) {
      await agentService.createAgent({
        projectId: id,
        name: "CEO",
        role: "Chief Executive Officer",
        type: "orchestrator",
        isDefault: true,
        adapterType: "nvidia",
        status: "ready",
        capabilities: ["orchestration", "planning"],
        systemInstructions: fs.readFileSync(path.join(process.cwd(), "CEO_INSTRUCTIONS.md"), "utf-8")
      });
    }

    return { id, name };
  }

  async getProjects() {
    return await ProjectModel.find().lean();
  }

  async deleteProject(id: string) {
    await ProjectModel.deleteOne({ id });
    await AgentModel.deleteMany({ projectId: id });
    await MissionModel.deleteMany({ projectId: id });
    await GoalModel.deleteMany({ projectId: id });
    await WorkflowModel.deleteMany({ projectId: id });
    await TaskModel.deleteMany({ projectId: id });
    await ExecutionModel.deleteMany({ projectId: id });
    await EventModel.deleteMany({ projectId: id });
    await MessageModel.deleteMany({ projectId: id });
    await TokenUsageModel.deleteMany({ projectId: id });
  }

  // Missions
  async createMission(projectId: string, description: string) {
    const id = randomUUID();
    await MissionModel.create({ id, projectId, description, createdAt: new Date(), updatedAt: new Date() });
    return { id, projectId, description };
  }

  async getMissions(projectId: string) {
    return await MissionModel.find({ projectId }).lean();
  }

  // Goal & Workflow Planning
  async planGoal(goalDescription: string, projectId?: string, missionId?: string, existingGoalId?: string) {
    const workflowTemplate = await ceoAgent.planGoal(goalDescription, projectId, missionId, existingGoalId);
    return workflowTemplate;
  }

  async orchestrateGoal(goalDescription: string, projectId?: string, missionId?: string, existingGoalId?: string) {
    const goalId = existingGoalId || randomUUID();
    
    const existingRun = await OrchestrationRunModel.findOne({ 
      $or: [
        { goalId },
        ...(projectId ? [{ projectId }] : [])
      ],
      status: { $nin: ['ORCHESTRATION_COMPLETED', 'ORCHESTRATION_FAILED'] }
    }).sort({ createdAt: -1 }).lean();
    if (existingRun) {
       return { runId: existingRun.id, goalId: existingRun.goalId, status: existingRun.status };
    }
    
    if (!existingGoalId) {
      await GoalModel.create({
        id: goalId,
        projectId: projectId || null,
        description: goalDescription,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date()
      });
    }

    const runId = randomUUID();
    await OrchestrationRunModel.create({
      id: runId,
      goalId,
      projectId: projectId || null,
      status: 'INITIALIZED',
      attempt: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return { runId, goalId, status: 'INITIALIZED' };
  }
  
  async getOrchestrationRun(runId: string) {
     return await OrchestrationRunModel.findOne({ id: runId }).lean();
  }

  async executePlan(workflowTemplate: WorkflowTemplate) {
    const workflow = await workflowEngine.startWorkflow(workflowTemplate);

    // Trigger sub-agent generation for any C-Suite orchestration tasks
    const orchestrationTasks = await TaskModel.find({ 
      workflowId: workflow.id, 
      type: 'ORCHESTRATION_TASK' 
    }).lean();

    for (const task of orchestrationTasks) {
      if (task.assigneeAgentId) {
        csuiteOrchestrator.planSubTasks(task.goalId, task.projectId || undefined, task.assigneeAgentId).catch(err => {
          console.error(`[executePlan] Failed subagent orchestration for task ${task.id}:`, err);
        });
      }
    }

    return workflow;
  }

  // Agent Management
  async registerAgent(data: any, projectId?: string) {
    if (projectId) data.projectId = projectId;
    return agentService.createAgent(data);
  }

  async getAgent(id: string) {
    return agentService.getAgent(id);
  }

  async updateAgent(id: string, data: any) {
    return agentService.updateAgent(id, data);
  }

  async deleteAgent(id: string) {
    const agent = await AgentModel.findOne({ id }).lean();
    if (!agent) {
      throw new Error("Agent not found");
    }
    if (agent.isDefault || (agent.name === 'CEO' && agent.role === 'Chief Executive Officer')) {
      throw new Error("Cannot delete the default Master Orchestrator (CEO)");
    }

    if (agent.type === 'CSUITE_AGENT') {
      const subAgents = await AgentModel.find({ parentAgentId: id }).lean();
      const subAgentIds = subAgents.map((a: any) => a.id);
      
      if (subAgentIds.length > 0) {
        await AgentModel.deleteMany({ parentAgentId: id });
        await TaskModel.deleteMany({ assigneeAgentId: { $in: subAgentIds } });
      }
      
      await TaskModel.deleteMany({ assigneeAgentId: id });
    } else {
      await TaskModel.deleteMany({ assigneeAgentId: id });
    }

    await AgentModel.deleteOne({ id });

    return { success: true, id };
  }

  // Tasks
  async createTask(data: CreateTaskOptions, projectId?: string) {
    const taskData = projectId ? { ...data, projectId } : data;
    const task = await taskEngine.createTask(taskData as any);
    await eventEngine.publish({ type: "TASK_CREATED", payload: { taskId: task.id, title: task.title } });

    if (task.status === "pending") {
      await eventEngine.publish({ type: "CAPABILITY_REQUIRED", payload: { taskId: task.id, capabilities: data.requiredCapabilities || [] } });
      
      let agentId = (data as any).assigneeAgentId;
      if (!agentId) {
        agentId = await agentRouter.routeTask(data.requiredCapabilities || []);
      }

      if (!agentId) {
        await eventEngine.publish({ type: "AGENT_MATCH_NOT_FOUND", payload: { taskId: task.id } });
        await eventEngine.publish({ type: "AGENT_CREATION_REQUESTED", payload: { taskId: task.id, capabilities: data.requiredCapabilities || [] } });
        
        const newAgent = await dynamicAgentFactory.createAgentForCapabilities(data.requiredCapabilities || [], data.description || task.title);
        agentId = newAgent.id;
        
        await eventEngine.publish({ type: "DYNAMIC_AGENT_CREATED", payload: { agentId, name: newAgent.name, role: newAgent.role } });
      } else {
        await eventEngine.publish({ type: "AGENT_SELECTED", payload: { taskId: task.id, agentId } });
      }

      await taskEngine.assignTask(task.id, agentId);
      await eventEngine.publish({
        type: "TASK_ASSIGNED",
        payload: { taskId: task.id, agentId }
      });
    }
    return task;
  }

  async getTask(id: string) {
    return taskEngine.getTask(id);
  }

  async getAllTasks(projectId?: string) {
    if (projectId) {
      return await TaskModel.find({ projectId }).lean();
    }
    return await TaskModel.find().lean();
  }

  async getGoals(projectId?: string) {
    if (projectId) {
      return await GoalModel.find({ projectId }).lean();
    }
    return await GoalModel.find().lean();
  }

  async getWorkflows(projectId?: string) {
    if (projectId) {
      return await WorkflowModel.find({ projectId }).lean();
    }
    return await WorkflowModel.find().lean();
  }

  async getAllAgents(projectId?: string) {
    if (projectId) {
      return await AgentModel.find({ projectId }).lean();
    }
    return await AgentModel.find().lean();
  }

  async getEvents(projectId?: string) {
    if (projectId) {
      return await EventModel.find({ projectId }).sort({ createdAt: 1 }).lean();
    }
    return await EventModel.find().sort({ createdAt: 1 }).lean();
  }

  async getExecutions(projectId?: string) {
    if (projectId) {
      return await ExecutionModel.find({ projectId }).lean();
    }
    return await ExecutionModel.find().lean();
  }

  // Governance
  async approveEscalation(agentId: string, taskId: string | undefined, approved: boolean) {
    await governanceService.resolveEscalation(agentId, taskId, approved);
  }
  // Messages (Chat)
  async createMessage(data: { projectId?: string, goalId?: string, taskId?: string, agentId: string, sender: string, recipient: string, role: string, content: string }) {
    const id = randomUUID();
    const msg = {
      id,
      projectId: data.projectId || null,
      goalId: data.goalId || null,
      taskId: data.taskId || null,
      agentId: data.agentId,
      sender: data.sender,
      recipient: data.recipient,
      role: data.role,
      content: data.content,
      createdAt: new Date()
    };
    await MessageModel.create(msg);
    return msg;
  }

  async getMessages(agentId: string, taskId?: string) {
    if (taskId) {
      return await MessageModel.find({ agentId, taskId }).lean();
    }
    return await MessageModel.find({ agentId }).lean();
  }
}

export const api = new OrchestrationAPI();
