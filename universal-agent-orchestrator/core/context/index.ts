import { ContextModel, GoalModel, TaskModel, WorkflowModel, AgentModel, ActivityLogModel } from "../../storage/schema";
import { ExecutionContext, Goal, Task, Workflow } from "../../adapters/contract";
import { randomUUID } from "crypto";

export class ContextManager {
  async assembleContext(taskId: string, agentId: string): Promise<ExecutionContext> {
    // 1. Fetch Task
    const taskRecord = await TaskModel.findOne({ id: taskId }).lean();
    if (!taskRecord) throw new Error("Task not found");

    const task: Task = {
      id: taskRecord.id,
      goalId: taskRecord.goalId,
      title: taskRecord.title || taskRecord.description || "Task",
      description: taskRecord.description || "",
      requiredCapabilities: JSON.parse(taskRecord.requiredCapabilities),
      status: taskRecord.status as any,
      dependencies: JSON.parse(taskRecord.dependencies)
    };

    // 2. Fetch Goal
    const goalRecord = await GoalModel.findOne({ id: taskRecord.goalId }).lean();
    let goal: Goal | undefined;
    if (goalRecord) {
      goal = {
        id: goalRecord.id,
        description: goalRecord.description,
        constraints: JSON.parse(goalRecord.constraints),
        status: goalRecord.status as any
      };
    } else {
      // Fallback if goal is missing for some reason
      goal = {
        id: taskRecord.goalId,
        description: "",
        constraints: {},
        status: "pending" as any
      };
    }

    // 3. Fetch Workflow
    let workflow: Workflow | undefined;
    if (taskRecord.workflowId) {
      const wfRecord = await WorkflowModel.findOne({ id: taskRecord.workflowId }).lean();
      if (wfRecord) {
        workflow = {
          id: wfRecord.id,
          goalId: wfRecord.goalId,
          status: wfRecord.status as any,
          tasks: [], // We can populate this if needed
          edges: JSON.parse(wfRecord.edges)
        };
      }
    }

    // 4. Fetch Agent Info
    const agentRecord = await AgentModel.findOne({ id: agentId }).lean();

    // 5. Fetch Execution History (Activity Logs)
    const historyRows = await ActivityLogModel.find({ taskId }).lean();

    // 6. Global Context (Environment specific, skipped for brevity but easily queried)

    return {
      global: {},
      goal,
      workflow,
      task,
      agent: {
        id: agentRecord?.id || agentId,
        role: agentRecord?.role || "Unknown Role",
      },
      history: historyRows,
    };
  }

  async setContext(scope: "global" | "goal" | "workflow" | "task" | "agent" | "execution", scopeId: string, payload: any) {
    // Upsert context payload
    await ContextModel.findOneAndUpdate(
      { scope, scopeId },
      { payload: JSON.stringify(payload), updatedAt: new Date() },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  }
}

export const contextManager = new ContextManager();
