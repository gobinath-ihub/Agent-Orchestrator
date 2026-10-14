import { OrchestrationRunModel, GoalModel, TaskModel, AgentModel } from "../../storage/schema";
import { ceoAgent } from "./ceo";
import { csuiteOrchestrator } from "./csuite_orchestrator";
import { OrchestrationError } from "./errors";
import { workflowEngine } from "../workflows/index";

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

  private async updateStatus(id: string, status: string, additional?: any) {
    await OrchestrationRunModel.updateOne({ id }, { $set: { status, updatedAt: new Date(), ...additional } });
  }

  private async processPendingRuns() {
    // Only fetch INITIALIZED or retrying runs
    const runs = await OrchestrationRunModel.find({ status: { $in: ['INITIALIZED', 'retrying'] } }).lean();
    
    for (const run of runs) {
      console.log(`[ORCHESTRATION] Initial orchestration started for run ${run.id}`);
      
      try {
        const goalRecord = await GoalModel.findOne({ id: run.goalId }).lean();
        if (!goalRecord) throw new Error("Goal not found");

        const existingCSuites = await AgentModel.find({ projectId: run.projectId, type: 'CSUITE_AGENT' }).lean();
        const existingOrchTasks = await TaskModel.find({ goalId: run.goalId, type: 'ORCHESTRATION_TASK' }).lean();

        if (existingCSuites.length === 0 || existingOrchTasks.length === 0) {
          // STATE 1: CEO_ANALYZING
          await this.updateStatus(run.id, 'CEO_ANALYZING');
          console.log(`[CEO] Analyzing project`);
          const workflowTemplate = await ceoAgent.planGoal(goalRecord.description, run.projectId || undefined, undefined, run.goalId);
          console.log(`[CEO] C-Suite selection completed`);

          // STATE 2: CSUITE_CREATING & CSUITE_TASKS_CREATING
          await this.updateStatus(run.id, 'CSUITE_TASKS_CREATING');
          console.log(`[CSUITE] C-Suite agents created`); // Handled internally by CEOAgent
          await workflowEngine.startWorkflow(workflowTemplate);
          console.log(`[TASK] C-Suite tasks created`);
        }

        // STATE 3: SUBAGENT_ORCHESTRATION
        await this.updateStatus(run.id, 'SUBAGENT_ORCHESTRATION');
        
        const orchestrationTasks = await TaskModel.find({ goalId: run.goalId, type: 'ORCHESTRATION_TASK' }).lean();
        
        // Bounded concurrency (e.g. max 2 at a time)
        const concurrencyLimit = 2;
        for (let i = 0; i < orchestrationTasks.length; i += concurrencyLimit) {
          const chunk = orchestrationTasks.slice(i, i + concurrencyLimit);
          await Promise.all(chunk.map(async (task: any) => {
            if (task.status === 'completed') return;
            await csuiteOrchestrator.planSubTasks(task.goalId, task.projectId, task.assigneeAgentId);
          }));
        }

        // Wait until all ORCHESTRATION_TASKs are completed
        const uncompletedTasks = await TaskModel.countDocuments({ goalId: run.goalId, type: 'ORCHESTRATION_TASK', status: { $ne: 'completed' } });
        if (uncompletedTasks > 0) {
          throw new Error("Not all C-Suite orchestration tasks completed successfully.");
        }

        // STATE 4: VALIDATING_HIERARCHY
        await this.updateStatus(run.id, 'VALIDATING_HIERARCHY');
        console.log(`[VALIDATION] Validating complete hierarchy`);
        
        console.log(`[VALIDATION] Checking duplicate agents`);
        const ceos = await AgentModel.find({ projectId: run.projectId, isDefault: true }).lean();
        if (ceos.length !== 1) throw new Error(`Expected exactly one CEO, found ${ceos.length}`);
        const ceo = ceos[0];

        const allAgents = await AgentModel.find({ projectId: run.projectId }).lean();
        const allTasks = await TaskModel.find({ projectId: run.projectId }).lean();

        console.log(`[VALIDATION] Checking hierarchy`);
        const csuites = allAgents.filter(a => a.type === 'CSUITE_AGENT');
        if (csuites.length === 0) throw new Error("No C-Suite agents generated");

        const cSuiteIds = new Set(csuites.map(a => a.id));
        const duplicateCSuites = new Set();
        const seenCSuites = new Set();
        
        for (const c of csuites) {
          if (c.parentAgentId !== ceo.id) throw new Error(`C-Suite ${c.id} has incorrect parentAgentId`);
          const key = c.role.toLowerCase().replace(/[^a-z0-9]/g, '-');
          if (seenCSuites.has(key)) duplicateCSuites.add(key);
          seenCSuites.add(key);
        }
        if (duplicateCSuites.size > 0) throw new Error(`Duplicate C-Suite agents found: ${Array.from(duplicateCSuites).join(', ')}`);

        const subAgents = allAgents.filter(a => a.type === 'DYNAMIC_AGENT');
        const duplicateSubAgents = new Set();
        const seenSubAgents = new Set();

        for (const sub of subAgents) {
          if (!sub.parentAgentId || !sub.reportsTo) throw new Error(`Sub-Agent ${sub.id} missing parent relationships`);
          if (!cSuiteIds.has(sub.parentAgentId)) throw new Error(`Sub-Agent ${sub.id} has invalid parentAgentId (not a C-Suite)`);
          if (sub.parentAgentId !== sub.reportsTo) throw new Error(`Sub-Agent ${sub.id} reportsTo does not match parentAgentId`);
          
          const key = `${sub.parentAgentId}:${sub.role.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
          if (seenSubAgents.has(key)) duplicateSubAgents.add(key);
          seenSubAgents.add(key);
          
          // Verify Sub-Agent tasks
          const myTasks = allTasks.filter(t => t.assigneeAgentId === sub.id && t.type === 'PROJECT_TASK');
          for (const t of myTasks) {
            if (t.status !== 'pending' && t.status !== 'blocked') throw new Error(`Sub-Agent task ${t.id} is not PENDING/BLOCKED`);
          }
        }
        if (duplicateSubAgents.size > 0) throw new Error(`Duplicate Sub-Agents found: ${Array.from(duplicateSubAgents).join(', ')}`);

        console.log(`[VALIDATION] Checking orphan agents`);
        for (const a of allAgents) {
          if (a.isDefault) continue;
          if (a.projectId !== run.projectId) throw new Error(`Agent ${a.id} has incorrect projectId`);
          if (!a.parentAgentId) throw new Error(`Orphan agent found: ${a.id}`);
        }

        console.log(`[VALIDATION] Checking orphan tasks`);
        for (const t of allTasks) {
          if (!t.assigneeAgentId) throw new Error(`Orphan task found (no assignee): ${t.id}`);
          if (!allAgents.some(a => a.id === t.assigneeAgentId)) throw new Error(`Task ${t.id} assigned to non-existent agent`);
        }

        console.log(`[VALIDATION] Complete hierarchy validated`);

        // STATE 5: ORCHESTRATION_COMPLETED
        await this.updateStatus(run.id, 'ORCHESTRATION_COMPLETED', { completedAt: new Date() });
        console.log(`[ORCHESTRATION] ORCHESTRATION_COMPLETED`);

      } catch (err: any) {
        console.log(`[ORCHESTRATION] ORCHESTRATION_FAILED`);
        
        const attempt = run.attempt + 1;
        const maxRetries = 3;
        
        let retryable = false;
        if (err instanceof OrchestrationError) {
          retryable = err.retryable;
        }

        if (retryable && attempt < maxRetries) {
           console.warn(`[Heartbeat] Run ${run.id} transient failure. Scheduling retry (${attempt}/${maxRetries}): ${err.message}`);
           await this.updateStatus(run.id, 'retrying', { attempt, lastError: err.message });
        } else {
           console.error(`[Heartbeat] Run ${run.id} terminal failure: ${err.message}`);
           await this.updateStatus(run.id, 'ORCHESTRATION_FAILED', { attempt, lastError: err.message });
        }
      }
    }
  }
}

export const heartbeatRunner = new HeartbeatRunner();
