import { db } from "../../storage/db";
import { orchestrationRuns, goals } from "../../storage/schema";
import { eq, inArray } from "drizzle-orm";
import { ceoAgent } from "./ceo";
import { OrchestrationError } from "./errors";

export class HeartbeatRunner {
  private isRunning = false;
  
  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log("[HeartbeatRunner] Started");
    this.loop();
  }
  
  stop() {
    this.isRunning = false;
  }
  
  private async loop() {
    while (this.isRunning) {
      try {
        await this.processPendingRuns();
      } catch (err) {
        console.error("[Heartbeat] Loop error", err);
      }
      await new Promise(r => setTimeout(r, 2000)); // Check every 2s
    }
  }

  private async processPendingRuns() {
    const runs = await db.select().from(orchestrationRuns).where(inArray(orchestrationRuns.status, ['pending', 'retrying'])).all();
    
    for (const run of runs) {
      // Mark as running
      await db.update(orchestrationRuns).set({ status: 'running', updatedAt: new Date() }).where(eq(orchestrationRuns.id, run.id));
      console.log(`[Heartbeat] Processing run ${run.id} for goal ${run.goalId}`);
      
      try {
        const goalRecord = await db.select().from(goals).where(eq(goals.id, run.goalId)).get();
        if (!goalRecord) throw new Error("Goal not found");

        await ceoAgent.planGoal(goalRecord.description, run.projectId || undefined, undefined, run.goalId);
        
        await db.update(orchestrationRuns).set({ status: 'succeeded', completedAt: new Date(), updatedAt: new Date() }).where(eq(orchestrationRuns.id, run.id));
        console.log(`[Heartbeat] Run ${run.id} succeeded.`);
      } catch (err: any) {
        const attempt = run.attempt + 1;
        const maxRetries = 3;
        
        let retryable = false;
        if (err instanceof OrchestrationError) {
          retryable = err.retryable;
        }

        if (retryable && attempt < maxRetries) {
           console.warn(`[Heartbeat] Run ${run.id} transient failure. Scheduling retry (${attempt}/${maxRetries}): ${err.message}`);
           await db.update(orchestrationRuns).set({ 
             status: 'retrying', 
             attempt, 
             lastError: err.message,
             updatedAt: new Date() 
           }).where(eq(orchestrationRuns.id, run.id));
        } else {
           console.error(`[Heartbeat] Run ${run.id} terminal failure: ${err.message}`);
           await db.update(orchestrationRuns).set({ 
             status: 'failed', 
             attempt,
             lastError: err.message,
             updatedAt: new Date() 
           }).where(eq(orchestrationRuns.id, run.id));
        }
      }
    }
  }
}

export const heartbeatRunner = new HeartbeatRunner();
