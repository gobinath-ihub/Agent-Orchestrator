import { agentService } from "../registry/agents";
import { taskEngine, CreateTaskOptions } from "../core/tasks";
import { workflowEngine, WorkflowTemplate } from "../core/workflows";
import { agentRouter } from "../factory/router";
import { dynamicAgentFactory } from "../factory/builder";
import { eventEngine } from "../core/execution/events";
import { governanceService } from "../governance";
import { ceoAgent } from "../core/orchestrator/ceo";

import { db } from "../storage/db";
import { goals, tasks, workflows, agents, executions, events as eventsTable, projects, missions, messages } from "../storage/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

export class OrchestrationAPI {
  // Projects
  async createProject(name: string) {
    const id = randomUUID();
    const now = new Date();
    await db.insert(projects).values({ id, name, createdAt: now, updatedAt: now });

    const existingCeos = await db.select().from(agents).where(
      require("drizzle-orm").and(
        require("drizzle-orm").eq(agents.projectId, id),
        require("drizzle-orm").eq(agents.isDefault, true)
      )
    );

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
        systemInstructions: require("fs").readFileSync(require("path").join(process.cwd(), "CEO_INSTRUCTIONS.md"), "utf-8")
      });
    }

    return { id, name };
  }

  async getProjects() {
    return db.select().from(projects).all();
  }

  async deleteProject(id: string) {
    await db.delete(projects).where(eq(projects.id, id));
    await db.delete(agents).where(eq(agents.projectId, id));
    await db.delete(missions).where(eq(missions.projectId, id));
    await db.delete(goals).where(eq(goals.projectId, id));
    await db.delete(workflows).where(eq(workflows.projectId, id));
    await db.delete(tasks).where(eq(tasks.projectId, id));
    await db.delete(executions).where(eq(executions.projectId, id));
    await db.delete(eventsTable).where(eq(eventsTable.projectId, id));
  }

  // Missions
  async createMission(projectId: string, description: string) {
    const id = randomUUID();
    await db.insert(missions).values({ id, projectId, description, createdAt: new Date(), updatedAt: new Date() });
    return { id, projectId, description };
  }

  async getMissions(projectId: string) {
    return db.select().from(missions).where(eq(missions.projectId, projectId)).all();
  }

  // Goal & Workflow Planning
  async planGoal(goalDescription: string, projectId?: string, missionId?: string, existingGoalId?: string) {
    const workflowTemplate = await ceoAgent.planGoal(goalDescription, projectId, missionId, existingGoalId);
    return workflowTemplate;
  }

  async orchestrateGoal(goalDescription: string, projectId?: string, missionId?: string, existingGoalId?: string) {
    const goalId = existingGoalId || randomUUID();
    
    const existingRun = await db.select().from(require("../storage/schema").orchestrationRuns).where(eq(require("../storage/schema").orchestrationRuns.goalId, goalId)).get();
    if (existingRun && ['pending', 'running', 'retrying'].includes(existingRun.status)) {
       return { runId: existingRun.id, goalId, status: existingRun.status };
    }
    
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

    const runId = randomUUID();
    await db.insert(require("../storage/schema").orchestrationRuns).values({
      id: runId,
      goalId,
      projectId: projectId || null,
      status: 'pending',
      attempt: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    });

    return { runId, goalId, status: 'pending' };
  }
  
  async getOrchestrationRun(runId: string) {
     return db.select().from(require("../storage/schema").orchestrationRuns).where(eq(require("../storage/schema").orchestrationRuns.id, runId)).get();
  }

  async executePlan(workflowTemplate: WorkflowTemplate) {
    const workflow = await workflowEngine.startWorkflow(workflowTemplate);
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
      return db.select().from(tasks).where(eq(tasks.projectId, projectId)).all();
    }
    return db.select().from(tasks).all();
  }

  async getGoals(projectId?: string) {
    if (projectId) {
      return db.select().from(goals).where(eq(goals.projectId, projectId)).all();
    }
    return db.select().from(goals).all();
  }

  async getWorkflows(projectId?: string) {
    if (projectId) {
      return db.select().from(workflows).where(eq(workflows.projectId, projectId)).all();
    }
    return db.select().from(workflows).all();
  }

  async getAllAgents(projectId?: string) {
    if (projectId) {
      return db.select().from(agents).where(eq(agents.projectId, projectId)).all();
    }
    return db.select().from(agents).all();
  }

  async getEvents(projectId?: string) {
    if (projectId) {
      return db.select().from(eventsTable).where(eq(eventsTable.projectId, projectId)).orderBy(eventsTable.createdAt).all();
    }
    return db.select().from(eventsTable).orderBy(eventsTable.createdAt).all();
  }

  async getExecutions(projectId?: string) {
    if (projectId) {
      return db.select().from(executions).where(eq(executions.projectId, projectId)).all();
    }
    return db.select().from(executions).all();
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
    await db.insert(messages).values(msg);
    return msg;
  }

  async getMessages(agentId: string, taskId?: string) {
    if (taskId) {
      return db.select().from(messages).where(
        require("drizzle-orm").and(
          require("drizzle-orm").eq(messages.agentId, agentId),
          require("drizzle-orm").eq(messages.taskId, taskId)
        )
      ).all();
    }
    return db.select().from(messages).where(eq(messages.agentId, agentId)).all();
  }
}

export const api = new OrchestrationAPI();
