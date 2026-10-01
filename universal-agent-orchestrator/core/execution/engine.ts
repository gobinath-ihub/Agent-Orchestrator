import { taskEngine } from "../tasks";
import { contextManager } from "../context";
import { ClaudeAgentRuntime } from "../../adapters/claude";
import { OpenAIAgentRuntime } from "../../adapters/openai";
import { UniversalAgentContract } from "../../adapters/contract";
import { ExecutionModel } from "../../storage/schema";
import { randomUUID } from "crypto";
import { eventEngine } from "./events";
import { agentService } from "../../registry/agents";


console.log("[ExecutionEngine] Module loaded");

export class ExecutionEngine {
  constructor() {
    console.log("[ExecutionEngine] Constructor called");

    // Listen for TASK_ASSIGNED
    eventEngine.on("TASK_ASSIGNED", async (event) => {
      console.log(`[ExecutionEngine] Received TASK_ASSIGNED for task ${event.payload.taskId}`);
      const { taskId, agentId } = event.payload;
      const agent = await agentService.getAgent(agentId);

      if (agent) {
        console.log(`[ExecutionEngine] Task assigned to agent (${agent.role}, type: ${agent.type}).`);
        
        try {
          const task = await require('../../storage/schema').TaskModel.findOne({ id: taskId }).lean();
          if (!task) return;

          if (task.type === "ORCHESTRATION_TASK") {
            console.log(`[ExecutionEngine] Task ${taskId} is an ORCHESTRATION_TASK. Will be handled by runner.`);
            return;
          } else {
            console.log(`[ExecutionEngine] Task ${taskId} is a PROJECT_TASK. Remaining PENDING.`);
            return;
          }
        } catch (err) {
          console.error(`[ExecutionEngine] Failed to process TASK_ASSIGNED:`, err);
        }
      }
    });

    eventEngine.on("TASK_DIRECT_EXECUTION", async (event) => {
      const { taskId, agentId } = event.payload;
      await this.executeTask(taskId, agentId);
    });
  }

  async executeTask(taskId: string, agentId: string) {
    const executionId = randomUUID();
    const now = new Date();

    // 1. Log Execution Start
    await ExecutionModel.create({
      id: executionId,
      taskId,
      agentId,
      status: "running",
      startedAt: now
    });

    await eventEngine.publish({
      type: "TASK_STARTED" as any, // Cast to any to bypass TS for custom events temporarily if needed
      payload: { taskId, agentId }
    });

    try {
      // 2. Fetch Agent Details
      const agent = await agentService.getAgent(agentId);
      if (!agent) throw new Error("Agent not found");

      await eventEngine.publish({
        type: "AGENT_STARTED" as any,
        payload: { agentId, name: agent.name }
      });

      // 3. Assemble Context
      const context = await contextManager.assembleContext(taskId, agentId);

      // 4. Instantiate Adapter Runtime
      let runtime: UniversalAgentContract;
      if (agent.adapterType === "claude") {
        runtime = new ClaudeAgentRuntime(agentId, agent.systemInstructions || "");
      } else if (agent.adapterType === "openai") {
        runtime = new OpenAIAgentRuntime(agentId, agent.systemInstructions || "");
      } else if (agent.adapterType === "nvidia") {
        const { NvidiaAgentRuntime } = require("../../adapters/nvidia");
        runtime = new NvidiaAgentRuntime(agentId, agent.systemInstructions || "");
      } else {
        throw new Error(`Unsupported adapter type: ${agent.adapterType}`);
      }

      // 5. Execute via Universal Contract
      // Note: We'd pass capabilities (tools) from the registry, simplified here.
      const result = await runtime.execute(context.task, context, []);

      // 6. Handle Result & Update State
      if (result.status === "success") {
        await taskEngine.updateTask(taskId, { status: "completed" });
        await taskEngine.resolveDependencies(taskId);

        await eventEngine.publish({
          type: "TASK_COMPLETED",
          payload: { taskId, agentId, result: result.output }
        });
      } else if (result.status === "escalation") {
        await taskEngine.updateTask(taskId, { status: "blocked" }); // Blocked pending human
        await eventEngine.publish({
          type: "ESCALATION",
          payload: { taskId, agentId, reason: result.output }
        });
      } else {
        await taskEngine.updateTask(taskId, { status: "failed" });
        await eventEngine.publish({
          type: "TASK_FAILED",
          payload: { taskId, agentId, error: result.error }
        });
      }

      // 7. Update Execution Log
      await ExecutionModel.updateOne({ id: executionId }, {
        $set: {
          status: result.status === "success" ? "completed" : "failed",
          result: JSON.stringify(result),
          completedAt: new Date()
        }
      });

    } catch (error: any) {
      console.error(`Execution failed for task ${taskId}:`, error);
      await taskEngine.updateTask(taskId, { status: "failed" });
      await ExecutionModel.updateOne({ id: executionId }, {
        $set: {
          status: "failed",
          error: error.message,
          completedAt: new Date()
        }
      });
      await eventEngine.publish({
        type: "TASK_FAILED",
        payload: { taskId, agentId, error: error.message }
      });
    }
  }
}

export const executionEngine = new ExecutionEngine();
