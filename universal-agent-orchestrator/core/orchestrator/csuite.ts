import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { WorkflowTemplate } from "../workflows";
import { capabilityRegistry } from "../../registry/capabilities";
import { AgentModel, MessageModel, TaskModel } from "../../storage/schema";
import { llmFactory } from "../../llm";
import { agentService } from "../../registry/agents";
import { OrchestrationError } from "./errors";
import { buildCSuitePrompt } from "./prompts/csuite";
import { taskEngine } from "../tasks";

export interface CSuitePlanOutput {
  analysis: {
    summary: string;
    objective: string;
    requiredCapabilities: string[];
  };
  specialists: {
    role: string;
    name: string;
    reasoning: string;
    capabilities: string[];
    responsibility: string;
    systemPrompt: string;
    tasks: {
      title: string;
      description: string;
      dependencies: string[];
    }[];
  }[];
}

export class CSuiteAgentOrchestrator {
  async planTask(taskId: string, agentId: string) {
    console.log(`[C-Suite] Agent ${agentId} is breaking down task ${taskId}`);
    
    const task = await TaskModel.findOne({ id: taskId }).lean();
    if (!task) throw new Error("Task not found");

    const agent = await AgentModel.findOne({ id: agentId }).lean();
    if (!agent) throw new Error("Agent not found");

    const provider = llmFactory.getProvider("nvidia");
    let apiKey;
    
    // We'll try to use the CEO's API key if the C-Suite doesn't have one configured
    const ceoRecord = await AgentModel.findOne({ isDefault: true }).lean();
    if (ceoRecord && ceoRecord.adapterConfig) {
      try {
        const cfg = JSON.parse(ceoRecord.adapterConfig);
        apiKey = cfg.apiKey;
      } catch (e) {}
    }

    if (!apiKey && !provider.isConfigured() && provider.name !== "mock") {
      throw new Error("NVIDIA_API_KEY is missing.");
    }

    const prompt = buildCSuitePrompt(
      agent.role,
      agent.systemInstructions || "",
      task.title,
      task.description || ""
    );

    // Call LLM
    // Note: We use analyzeGoal here because it is a generic structured JSON generation method in the providers.
    // However, the provider's `analyzeGoal` parses specifically for `cSuiteLeaders`. 
    // We need to use `generateResponse` and parse it ourselves since the schema is different.
    
    let parsed: CSuitePlanOutput | null = null;
    let attempts = 0;
    let lastError = null;

    while (attempts < 3 && !parsed) {
      attempts++;
      try {
        const responseText = await provider.generateResponse!(
          "You are a master orchestrator for technical sub-tasks.",
          prompt + "\n\nCRITICAL INSTRUCTION: You MUST output ONLY valid JSON. Do not include markdown blocks. Keep all text fields concise.",
          apiKey
        );

        const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        let jsonStr = jsonMatch ? jsonMatch[1] : responseText;
        
        const startIndex = jsonStr.indexOf('{');
        const endIndex = jsonStr.lastIndexOf('}');
        if (startIndex === -1 || endIndex === -1) {
          throw new Error("The AI service returned an unparseable response.");
        }
        jsonStr = jsonStr.substring(startIndex, endIndex + 1);
        parsed = JSON.parse(jsonStr) as CSuitePlanOutput;
      } catch (e: any) {
        lastError = e;
        console.warn(`[C-Suite] Attempt ${attempts} failed to parse JSON: ${e.message}`);
        console.log("--- RAW RESPONSE ---");
        console.log(responseText);
        console.log("--------------------");
      }
    }

    if (!parsed) {
      console.error("Failed to parse CSuite LLM output after 3 attempts", lastError);
      throw new Error("Failed to parse specialist generation plan.");
    }

    // Process capabilities
    for (const cap of parsed.analysis.requiredCapabilities) {
      if (!(await capabilityRegistry.getCapability(cap))) {
        await capabilityRegistry.registerCapability({
          name: cap,
          description: `Dynamically identified capability during C-Suite breakdown: ${cap}`,
          inputSchema: "{}",
          outputSchema: "{}"
        });
      }
    }

    // Process Specialists & Tasks
    const subTasks: any[] = [];
    for (const spec of parsed.specialists) {
      // Create sub-agent
      const newAgent = await agentService.createAgent({
        projectId: task.projectId,
        name: spec.name,
        role: spec.role,
        type: "worker",
        status: "ready",
        adapterType: "gemini",
        capabilities: spec.capabilities,
        systemInstructions: spec.systemPrompt,
        reportsTo: agentId
      });
      const newAgentId = newAgent.id;

      await eventEngine.publish({
        type: "DYNAMIC_AGENT_CREATED",
        payload: { agentId: newAgentId, name: spec.name, role: spec.role }
      });

      // Create tasks for this specialist
      for (const t of spec.tasks) {
        const subTaskId = randomUUID();
        const newTask = await taskEngine.createTask({
          id: subTaskId,
          projectId: task.projectId,
          goalId: task.goalId,
          workflowId: task.workflowId,
          parentId: taskId, // Link to the parent task!
          title: t.title,
          description: t.description,
          requiredCapabilities: spec.capabilities,
          dependencies: t.dependencies // note: these are titles right now, need ID resolution
        });
        
        await taskEngine.assignTask(subTaskId, newAgentId);
        
        subTasks.push({ 
          id: subTaskId, 
          title: t.title, 
          agentId: newAgentId,
          dependencies: t.dependencies
        });
      }
    }

    // Resolve dependencies by replacing titles with IDs
    for (const st of subTasks) {
      if (st.dependencies && st.dependencies.length > 0) {
        const depIds = st.dependencies.map((depTitle: string) => {
          const matched = subTasks.find(x => x.title === depTitle);
          return matched ? matched.id : null;
        }).filter(Boolean);
        
        await taskEngine.updateTask(st.id, { dependencies: depIds });
      }
    }

    // Update parent task to indicate it has been broken down (maybe "in_progress" or "delegated")
    // For our system, we'll mark it as "delegated" so it's clear it's not a leaf node
    await taskEngine.updateTask(taskId, { status: "delegated" });
    
    console.log(`[C-Suite] Successfully broke down task ${taskId} into ${subTasks.length} sub-tasks.`);
  }
}

export const cSuiteAgent = new CSuiteAgentOrchestrator();
