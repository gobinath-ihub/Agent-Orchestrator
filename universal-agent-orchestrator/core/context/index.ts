import { db } from "../../storage/db";
import { contexts, goals, tasks, workflows, agents, activityLogs } from "../../storage/schema";
import { eq } from "drizzle-orm";
import { ExecutionContext, Goal, Task, Workflow } from "../../adapters/contract";

export class ContextManager {
  async assembleContext(taskId: string, agentId: string): Promise<ExecutionContext> {
    // 1. Fetch Task
    const taskRows = await db.select().from(tasks).where(eq(tasks.id, taskId));
    const taskRecord = taskRows[0];
    if (!taskRecord) throw new Error("Task not found");

    const task: Task = {
      id: taskRecord.id,
      goalId: taskRecord.goalId,
      description: taskRecord.description || "",
      requiredCapabilities: JSON.parse(taskRecord.requiredCapabilities),
      status: taskRecord.status as any,
      dependencies: JSON.parse(taskRecord.dependencies)
    };

    // 2. Fetch Goal
    const goalRows = await db.select().from(goals).where(eq(goals.id, taskRecord.goalId));
    const goalRecord = goalRows[0];
    const goal: Goal = {
      id: goalRecord.id,
      description: goalRecord.description,
      constraints: JSON.parse(goalRecord.constraints),
      status: goalRecord.status as any
    };

    // 3. Fetch Workflow
    let workflow: Workflow | undefined;
    if (taskRecord.workflowId) {
      const wfRows = await db.select().from(workflows).where(eq(workflows.id, taskRecord.workflowId));
      if (wfRows.length > 0) {
        workflow = {
          id: wfRows[0].id,
          goalId: wfRows[0].goalId,
          status: wfRows[0].status as any,
          tasks: [], // We can populate this if needed
          edges: JSON.parse(wfRows[0].edges)
        };
      }
    }

    // 4. Fetch Agent Info
    const agentRows = await db.select().from(agents).where(eq(agents.id, agentId));
    const agentRecord = agentRows[0];

    // 5. Fetch Execution History (Activity Logs)
    const historyRows = await db.select().from(activityLogs).where(eq(activityLogs.taskId, taskId));

    // 6. Global Context (Environment specific, skipped for brevity but easily queried)

    return {
      global: {},
      goal,
      workflow,
      task,
      agent: {
        id: agentRecord.id,
        role: agentRecord.role,
      },
      history: historyRows,
    };
  }

  async setContext(scope: "global" | "goal" | "workflow" | "task" | "agent" | "execution", scopeId: string, payload: any) {
    // Upsert context payload
    // Simplified since better-sqlite3 doesn't easily do onConflictDoUpdate out of the box in this basic config without explicit unique constraints.
  }
}

export const contextManager = new ContextManager();
