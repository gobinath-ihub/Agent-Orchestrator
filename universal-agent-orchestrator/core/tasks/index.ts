import { TaskModel } from "../../storage/schema";
import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { agentRouter } from "../../factory/router";
import { dynamicAgentFactory } from "../../factory/builder";

export interface CreateTaskOptions {
  id?: string;
  projectId?: string;
  goalId: string;
  workflowId?: string;
  parentId?: string;
  title: string;
  description?: string;
  requiredCapabilities?: string[];
  dependencies?: string[];
}

export interface UpdateTaskOptions {
  title?: string;
  description?: string;
  status?: string;
  assigneeAgentId?: string;
  dependencies?: string[];
}

export class TaskEngine {
  async getTask(id: string) {
    return await TaskModel.findOne({ id }).lean();
  }

  async listTasksByGoal(goalId: string) {
    return await TaskModel.find({ goalId }).lean();
  }

  async createTask(data: CreateTaskOptions) {
    const id = data.id || randomUUID();
    const now = new Date();

    const initialStatus = (data.dependencies && data.dependencies.length > 0) ? "blocked" : "pending";

    const newTask = await TaskModel.create({
      id: data.id || randomUUID(),
      projectId: data.projectId,
      goalId: data.goalId,
      workflowId: data.workflowId || null,
      parentId: data.parentId || null,
      title: data.title,
      description: data.description || null,
      requiredCapabilities: JSON.stringify(data.requiredCapabilities || []),
      dependencies: JSON.stringify(data.dependencies || []),
      status: initialStatus,
      createdAt: now,
      updatedAt: now,
    });

    return newTask.toObject();
  }

  async assignTask(taskId: string, agentId: string) {
    return this.updateTask(taskId, { assigneeAgentId: agentId, status: "ready" });
  }

  async updateTask(id: string, data: UpdateTaskOptions) {
    const existing = await this.getTask(id);
    if (!existing) {
      throw new Error("Task not found");
    }

    const updates: any = { updatedAt: new Date() };
    if (data.title !== undefined) updates.title = data.title;
    if (data.description !== undefined) updates.description = data.description;
    if (data.status !== undefined) {
      updates.status = data.status;
      if (data.status === "in_progress" && !existing.startedAt) {
        updates.startedAt = new Date();
      }
      if (data.status === "completed" || data.status === "failed") {
        updates.completedAt = new Date();
      }
    }
    if (data.assigneeAgentId !== undefined) updates.assigneeAgentId = data.assigneeAgentId;
    if (data.dependencies !== undefined) updates.dependencies = JSON.stringify(data.dependencies);

    await TaskModel.updateOne({ id }, { $set: updates });
    return await this.getTask(id);
  }

  // Called when a task completes to unblock dependents
  async resolveDependencies(completedTaskId: string) {
    const blockedTasks = await TaskModel.find({ status: "blocked" }).lean();
    
    for (const task of blockedTasks) {
      const deps: string[] = JSON.parse(task.dependencies);
      if (deps.includes(completedTaskId)) {
        // Fetch all dependencies to check if they are all complete
        if (deps.length > 0) {
          const depTasks = await TaskModel.find({ id: { $in: deps } }).lean();
          const allComplete = depTasks.every(t => t.status === "completed");
          if (allComplete) {
            await this.updateTask(task.id, { status: "pending" });
            
            // Route the task
            const requiredCapabilities = JSON.parse(task.requiredCapabilities || "[]");
            let agentId = await agentRouter.routeTask(requiredCapabilities);
            if (!agentId) {
              const newAgent = await dynamicAgentFactory.createAgentForCapabilities(requiredCapabilities, task.description || task.title);
              agentId = newAgent.id;
            }

            await this.assignTask(task.id, agentId as string);
            await eventEngine.publish({
              type: "TASK_ASSIGNED",
              payload: { taskId: task.id, agentId }
            });
          }
        }
      }
    }
  }
}

export const taskEngine = new TaskEngine();
