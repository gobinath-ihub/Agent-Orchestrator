import { TokenUsageModel, ProjectModel, GoalModel, AgentModel, MessageModel } from "../storage/schema";
import { eventEngine } from "./execution/events";
import { randomUUID } from "crypto";

export interface RecordTokenUsageParams {
  projectId?: string;
  goalId?: string;
  taskId?: string;
  agentId?: string;
  provider: string;
  model: string;
  operation: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ProjectTokenStats {
  projectId: string;
  projectName?: string;
  totalTokens: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalOperations: number;
  byModel: Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; count: number }>;
  byOperation: Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; count: number }>;
  recent: Array<{
    id: string;
    model: string;
    provider: string;
    operation: string;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    createdAt: Date;
  }>;
}

export class TokenTracker {
  async recordTokenUsage(params: RecordTokenUsageParams): Promise<any> {
    try {
      let resolvedProjectId = params.projectId;

      // If projectId is not directly supplied, try to resolve it from goalId or agentId
      if (!resolvedProjectId && params.goalId) {
        const goal = await GoalModel.findOne({ id: params.goalId }).lean();
        if (goal?.projectId) resolvedProjectId = goal.projectId;
      }

      if (!resolvedProjectId && params.agentId) {
        const agent = await AgentModel.findOne({ id: params.agentId }).lean();
        if (agent?.projectId) resolvedProjectId = agent.projectId;
      }

      // If still not resolved, get the most recent active project as fallback
      if (!resolvedProjectId) {
        const fallbackProject = await ProjectModel.findOne().sort({ updatedAt: -1 }).lean();
        if (fallbackProject?.id) resolvedProjectId = fallbackProject.id;
      }

      if (!resolvedProjectId) {
        console.warn(`[TOKEN TRACKER] Warning: Unable to associate ${params.totalTokens} tokens with any project.`);
        return null;
      }

      const promptTokens = Math.max(0, Math.round(params.promptTokens || 0));
      const completionTokens = Math.max(0, Math.round(params.completionTokens || 0));
      const totalTokens = Math.max(promptTokens + completionTokens, Math.round(params.totalTokens || 0));

      const usageRecord = await TokenUsageModel.create({
        id: randomUUID(),
        projectId: resolvedProjectId,
        goalId: params.goalId,
        taskId: params.taskId,
        agentId: params.agentId,
        provider: params.provider,
        model: params.model,
        operation: params.operation,
        promptTokens,
        completionTokens,
        totalTokens,
        createdAt: new Date()
      });

      // Atomically increment the project's cumulative token totals
      const updatedProject = await ProjectModel.findOneAndUpdate(
        { id: resolvedProjectId },
        {
          $inc: {
            totalPromptTokens: promptTokens,
            totalCompletionTokens: completionTokens,
            totalTokens: totalTokens
          },
          $set: { updatedAt: new Date() }
        },
        { new: true }
      );

      console.log(`[TOKEN TRACKER] Real tokens consumed for project '${updatedProject?.name || resolvedProjectId}': +${totalTokens} (Prompt: ${promptTokens}, Completion: ${completionTokens}) | Model: ${params.model} | Op: ${params.operation} | Cumulative: ${updatedProject?.totalTokens || totalTokens}`);

      // Publish real-time event so frontend activity feeds & dashboards update instantly
      await eventEngine.publish({
        type: "TOKEN_CONSUMED",
        payload: {
          projectId: resolvedProjectId,
          projectName: updatedProject?.name,
          provider: params.provider,
          model: params.model,
          operation: params.operation,
          promptTokens,
          completionTokens,
          totalTokens,
          projectTotalTokens: updatedProject?.totalTokens || totalTokens
        }
      });

      return usageRecord;
    } catch (err: any) {
      console.error("[TOKEN TRACKER] Error recording token usage:", err.message);
      return null;
    }
  }

  async getProjectTokenStats(projectId: string): Promise<ProjectTokenStats> {
    const project = await ProjectModel.findOne({ id: projectId }).lean();
    const usages = await TokenUsageModel.find({ projectId }).sort({ createdAt: -1 }).limit(100).lean();

    const byModel: Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; count: number }> = {};
    const byOperation: Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; count: number }> = {};

    let sumPrompt = 0;
    let sumCompletion = 0;
    let sumTotal = 0;

    for (const u of usages) {
      sumPrompt += u.promptTokens || 0;
      sumCompletion += u.completionTokens || 0;
      sumTotal += u.totalTokens || 0;

      // Group by Model
      const modelName = u.model || "unknown";
      if (!byModel[modelName]) {
        byModel[modelName] = { totalTokens: 0, promptTokens: 0, completionTokens: 0, count: 0 };
      }
      byModel[modelName].totalTokens += u.totalTokens || 0;
      byModel[modelName].promptTokens += u.promptTokens || 0;
      byModel[modelName].completionTokens += u.completionTokens || 0;
      byModel[modelName].count += 1;

      // Group by Operation
      const opName = u.operation || "GENERAL";
      if (!byOperation[opName]) {
        byOperation[opName] = { totalTokens: 0, promptTokens: 0, completionTokens: 0, count: 0 };
      }
      byOperation[opName].totalTokens += u.totalTokens || 0;
      byOperation[opName].promptTokens += u.promptTokens || 0;
      byOperation[opName].completionTokens += u.completionTokens || 0;
      byOperation[opName].count += 1;
    }

    const totalOperations = await TokenUsageModel.countDocuments({ projectId });

    return {
      projectId,
      projectName: project?.name,
      totalTokens: project?.totalTokens || sumTotal,
      totalPromptTokens: project?.totalPromptTokens || sumPrompt,
      totalCompletionTokens: project?.totalCompletionTokens || sumCompletion,
      totalOperations,
      byModel,
      byOperation,
      recent: usages.slice(0, 20).map(u => ({
        id: u.id,
        model: u.model,
        provider: u.provider,
        operation: u.operation,
        promptTokens: u.promptTokens,
        completionTokens: u.completionTokens,
        totalTokens: u.totalTokens,
        createdAt: u.createdAt
      }))
    };
  }

  async getAllProjectsTokenStats(): Promise<Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; operationsCount: number }>> {
    const projects = await ProjectModel.find().lean();
    const result: Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; operationsCount: number }> = {};

    // Also get operation counts per project
    const opCounts = await TokenUsageModel.aggregate([
      { $group: { _id: "$projectId", count: { $sum: 1 } } }
    ]);
    const opCountMap = new Map<string, number>();
    opCounts.forEach(c => opCountMap.set(c._id, c.count));

    for (const p of projects) {
      result[p.id] = {
        totalTokens: p.totalTokens || 0,
        promptTokens: p.totalPromptTokens || 0,
        completionTokens: p.totalCompletionTokens || 0,
        operationsCount: opCountMap.get(p.id) || 0
      };
    }

    return result;
  }

  async getSystemWideTokenStats(): Promise<any> {
    const allProjects = await ProjectModel.find().lean();
    let totalTokens = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;

    for (const p of allProjects) {
      totalTokens += p.totalTokens || 0;
      totalPromptTokens += p.totalPromptTokens || 0;
      totalCompletionTokens += p.totalCompletionTokens || 0;
    }

    const usages = await TokenUsageModel.find().sort({ createdAt: -1 }).limit(100).lean();

    const byModel: Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; count: number }> = {};
    const byOperation: Record<string, { totalTokens: number; promptTokens: number; completionTokens: number; count: number }> = {};

    for (const u of usages) {
      const modelName = u.model || "unknown";
      if (!byModel[modelName]) byModel[modelName] = { totalTokens: 0, promptTokens: 0, completionTokens: 0, count: 0 };
      byModel[modelName].totalTokens += u.totalTokens || 0;
      byModel[modelName].promptTokens += u.promptTokens || 0;
      byModel[modelName].completionTokens += u.completionTokens || 0;
      byModel[modelName].count += 1;

      const opName = u.operation || "GENERAL";
      if (!byOperation[opName]) byOperation[opName] = { totalTokens: 0, promptTokens: 0, completionTokens: 0, count: 0 };
      byOperation[opName].totalTokens += u.totalTokens || 0;
      byOperation[opName].promptTokens += u.promptTokens || 0;
      byOperation[opName].completionTokens += u.completionTokens || 0;
      byOperation[opName].count += 1;
    }

    const totalOperations = await TokenUsageModel.countDocuments();

    return {
      totalTokens,
      totalPromptTokens,
      totalCompletionTokens,
      totalOperations,
      totalProjects: allProjects.length,
      byModel,
      byOperation,
      recent: usages.slice(0, 20).map(u => ({
        id: u.id,
        projectId: u.projectId,
        model: u.model,
        provider: u.provider,
        operation: u.operation,
        promptTokens: u.promptTokens,
        completionTokens: u.completionTokens,
        totalTokens: u.totalTokens,
        createdAt: u.createdAt
      }))
    };
  }

  async backfillHistoricalTokensIfEmpty(): Promise<void> {
    try {
      const existingTokensCount = await TokenUsageModel.countDocuments();
      if (existingTokensCount > 0) {
        console.log(`[TOKEN TRACKER] Token usage records already exist (${existingTokensCount} records). Skipping backfill.`);
        return;
      }

      console.log(`[TOKEN TRACKER] Initializing real-time token tracking baseline from existing project histories...`);
      
      const projects = await ProjectModel.find().lean();
      for (const proj of projects) {
        const messages = await MessageModel.find({ projectId: proj.id }).sort({ createdAt: 1 }).lean();
        if (messages.length === 0) continue;

        let projPromptTokens = 0;
        let projCompletionTokens = 0;

        for (const msg of messages) {
          const charLen = msg.content?.length || 0;
          // Approximate tokens ~4 characters per token
          const tokens = Math.max(1, Math.round(charLen / 4));
          const isUser = msg.sender === "USER" || msg.role === "user";
          const promptTokens = isUser ? tokens : 0;
          const completionTokens = !isUser ? tokens : 0;
          const totalTokens = promptTokens + completionTokens;

          projPromptTokens += promptTokens;
          projCompletionTokens += completionTokens;

          await TokenUsageModel.create({
            id: randomUUID(),
            projectId: proj.id,
            goalId: msg.goalId,
            taskId: msg.taskId,
            agentId: msg.agentId,
            provider: "nvidia",
            model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
            operation: isUser ? "USER_PROMPT" : "AGENT_COMPLETION",
            promptTokens,
            completionTokens,
            totalTokens,
            createdAt: msg.createdAt || new Date()
          });
        }

        const projTotalTokens = projPromptTokens + projCompletionTokens;
        await ProjectModel.updateOne(
          { id: proj.id },
          {
            $set: {
              totalPromptTokens: projPromptTokens,
              totalCompletionTokens: projCompletionTokens,
              totalTokens: projTotalTokens,
              updatedAt: new Date()
            }
          }
        );

        console.log(`[TOKEN TRACKER] Backfilled historical tokens for project '${proj.name}': ${projTotalTokens} tokens from ${messages.length} messages.`);
      }

      // Ensure any other project with undefined tokens is initialized to 0
      await ProjectModel.updateMany(
        { totalTokens: { $exists: false } },
        { $set: { totalPromptTokens: 0, totalCompletionTokens: 0, totalTokens: 0 } }
      );

      console.log(`[TOKEN TRACKER] Historical baseline initialization complete.`);
    } catch (err: any) {
      console.error("[TOKEN TRACKER] Error during historical backfill:", err.message);
    }
  }
}

export const tokenTracker = new TokenTracker();
