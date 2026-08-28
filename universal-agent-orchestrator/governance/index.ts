import { db } from "../storage/db";
import { activityLogs, agents } from "../storage/schema";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { eventEngine } from "../core/execution/events";

export class ActivityLogService {
  async logAction(agentId: string, action: string, details: Record<string, any>, taskId?: string, costCents: number = 0) {
    const id = randomUUID();
    
    await db.insert(activityLogs).values({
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
      const agentRows = await db.select().from(agents).where(eq(agents.id, agentId));
      if (agentRows[0]) {
        const spent = agentRows[0].spentMonthlyCents + costCents;
        await db.update(agents).set({ spentMonthlyCents: spent }).where(eq(agents.id, agentId));
        
        if (spent > agentRows[0].budgetMonthlyCents) {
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
    await db.update(agents).set({ status: "paused" }).where(eq(agents.id, agentId));

    // 3. Emit human-in-the-loop event
    await eventEngine.publish({
      type: "ESCALATION",
      payload: { agentId, taskId, reason, requiresApproval: true }
    });
  }

  async resolveEscalation(agentId: string, taskId: string | undefined, approved: boolean) {
    await activityLogService.logAction(agentId, "Escalation Resolved", { approved }, taskId);
    
    if (approved) {
      await db.update(agents).set({ status: "idle" }).where(eq(agents.id, agentId));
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
