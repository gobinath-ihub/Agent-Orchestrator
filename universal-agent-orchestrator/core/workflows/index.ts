import { db } from "../../storage/db";
import { workflows, goals } from "../../storage/schema";
import { taskEngine, CreateTaskOptions } from "../tasks";
import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { agentRouter } from "../../factory/router";
import { dynamicAgentFactory } from "../../factory/builder";

export interface WorkflowTemplate {
  projectId?: string;
  goalId: string;
  tasks: (Omit<CreateTaskOptions, "goalId" | "workflowId" | "dependencies"> & { id: string; dependencies?: string[]; assigneeAgentId?: string })[];
}

export class WorkflowEngine {
  /**
   * Instantiates a workflow from a template, creating all tasks and wiring up dependencies.
   */
  async startWorkflow(template: WorkflowTemplate) {
    const workflowId = randomUUID();
    const now = new Date();

    // 1. Create Workflow Record
    const edges: { from: string; to: string }[] = [];
    template.tasks.forEach(task => {
      if (task.dependencies) {
        task.dependencies.forEach(dep => {
          edges.push({ from: dep, to: task.id });
        });
      }
    });

    const [workflow] = await db.insert(workflows).values({
      id: workflowId,
      projectId: template.projectId,
      goalId: template.goalId,
      status: "active",
      edges: JSON.stringify(edges),
      createdAt: now,
      updatedAt: now
    }).returning();

    // 2. Create Tasks
    // Map template temporary IDs to actual DB IDs
    const idMap: Record<string, string> = {};
    for (const t of template.tasks) {
      idMap[t.id] = randomUUID();
    }

    for (const t of template.tasks) {
      const mappedDependencies = (t.dependencies || []).map(depId => idMap[depId]);
      
      const createdTask = await taskEngine.createTask({
        ...t,
        id: idMap[t.id], 
        projectId: template.projectId,
        goalId: template.goalId,
        workflowId: workflow.id,
        dependencies: mappedDependencies
      });

      await eventEngine.publish({ type: "TASK_CREATED", payload: { taskId: createdTask.id, title: createdTask.title } });
      console.log(`Task ${createdTask.id} created with status ${createdTask.status}`);

      if (t.assigneeAgentId && createdTask.status === "pending") {
        await taskEngine.assignTask(createdTask.id, t.assigneeAgentId);
        await eventEngine.publish({
          type: "TASK_ASSIGNED",
          payload: { taskId: createdTask.id, agentId: t.assigneeAgentId }
        });

        // 3. Persist CEO -> Executive Message
        const ceoRecord = await db.select().from(require("../../storage/schema").agents).where(require("drizzle-orm").eq(require("../../storage/schema").agents.isDefault, true)).get();
        const execRecord = await db.select().from(require("../../storage/schema").agents).where(require("drizzle-orm").eq(require("../../storage/schema").agents.id, t.assigneeAgentId)).get();
        
        if (ceoRecord && execRecord) {
          const assignmentText = `Your assigned task is to ${createdTask.title}.\n\nDescription:\n${createdTask.description || 'No description provided.'}\n\nPriority: ${createdTask.requiredCapabilities || 'Normal'}\n\nPlease begin execution.`;
          await db.insert(require("../../storage/schema").messages).values({
            id: randomUUID(),
            projectId: template.projectId || null,
            goalId: template.goalId,
            taskId: createdTask.id,
            agentId: execRecord.id,
            sender: ceoRecord.role,
            recipient: execRecord.role,
            role: "user", // The CEO is acting as the user providing instructions to the agent
            content: assignmentText,
            createdAt: new Date()
          });
        }
      }
    }

    return workflow;
  }
}

export const workflowEngine = new WorkflowEngine();
