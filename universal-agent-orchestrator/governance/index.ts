import { ActivityLogModel, AgentModel } from "../storage/schema";
import { randomUUID } from "crypto";
import { eventEngine } from "../core/execution/events";

export class ActivityLogService {
  async logAction(agentId: string, action: string, details: Record<string, any>, taskId?: string, costCents: number = 0) {
    const id = randomUUID();
    
    await ActivityLogModel.create({
      id,
      agentId,
      taskId: taskId || null,
      action,
      details: JSON.stringify(details),
      costCents,
      createdAt: new Date()
    });

    if (costCents > 0) {
      // Deduct from agent budget
      const agent = await AgentModel.findOne({ id: agentId }).lean();
      if (agent) {
        const spent = agent.spentMonthlyCents + costCents;
        await AgentModel.updateOne({ id: agentId }, { $set: { spentMonthlyCents: spent } });
        
        if (spent > agent.budgetMonthlyCents) {
          // Trigger budget escalation
          await governanceService.escalate(agentId, taskId, "Budget exceeded");
        }
      }
    }
  }
}

export class GovernanceService {
  async escalate(agentId: string, taskId: string | undefined, reason: string) {
    // 1. Log Escalation
    await activityLogService.logAction(agentId, "Escalation", { reason }, taskId);
    
    // 2. Pause Agent (optional, depending on strictness)
    await AgentModel.updateOne({ id: agentId }, { $set: { status: "paused" } });

    // 3. Emit human-in-the-loop event
    await eventEngine.publish({
      type: "ESCALATION",
      payload: { agentId, taskId, reason, requiresApproval: true }
    });
  }

  async resolveEscalation(agentId: string, taskId: string | undefined, approved: boolean) {
    await activityLogService.logAction(agentId, "Escalation Resolved", { approved }, taskId);
    
    if (approved) {
      await AgentModel.updateOne({ id: agentId }, { $set: { status: "idle" } });
      if (taskId) {
        // Re-wake task
        await eventEngine.publish({
          type: "TASK_CREATED", // Simulating re-queueing
          payload: { taskId, agentId }
        });
      }
    }
  }
}

export const activityLogService = new ActivityLogService();
export const governanceService = new GovernanceService();
