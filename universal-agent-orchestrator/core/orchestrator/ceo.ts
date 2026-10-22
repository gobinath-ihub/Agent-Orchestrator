import { randomUUID } from "crypto";
import { eventEngine } from "../execution/events";
import { WorkflowTemplate } from "../workflows";
import { capabilityRegistry } from "../../registry/capabilities";
import { GoalModel, ProjectModel, MissionModel, AgentModel, MessageModel, TaskModel } from "../../storage/schema";
import { llmFactory } from "../../llm";
import { agentService } from "../../registry/agents";
import { buildCeoPrompt, detectRequestedRole } from "./prompts/ceo";
import { OrchestrationError } from "./errors";

function getStandardCapabilitiesForRole(role: string): string[] {
  const upper = role.toUpperCase();
  if (upper === 'CMO' || upper.includes('MARKETING')) {
    return [
      "Market Research & Customer Segmentation",
      "Brand Strategy & Positioning",
      "Growth Marketing & Campaign Orchestration",
      "Customer Acquisition & Funnel Optimization",
      "Omnichannel Content & Communications"
    ];
  }
  if (upper === 'CFO' || upper.includes('FINANCE')) {
    return [
      "Financial Modeling & Forecasting",
      "Capital Allocation & ROI Analysis",
      "Budget Planning & Cost Control",
      "Cash Flow Management",
      "Financial Risk Assessment"
    ];
  }
  if (upper === 'CRO' || upper.includes('REVENUE')) {
    return [
      "Sales Pipeline Architecture",
      "Go-To-Market Strategy",
      "Pricing & Packaging Optimization",
      "Revenue Operations & Forecasting",
      "Enterprise Deal Negotiation"
    ];
  }
  if (upper === 'CLO' || upper.includes('LEGAL')) {
    return [
      "Corporate Governance & Compliance",
      "Contract Drafting & Negotiation",
      "Intellectual Property Strategy",
      "Regulatory Risk Management",
      "Data Privacy & Terms of Service"
    ];
  }
  return [
    "Domain Strategy & Governance",
    "Operational Excellence",
    "Cross-functional Leadership",
    "Performance Optimization",
    "Resource Planning"
  ];
}

function getWords(text: string): Set<string> {
  const normalized = (text || "").toLowerCase().replace(/[^\w\s]/g, "");
  const words = normalized.split(/\s+/).filter(w => w.length > 2 && !['and', 'the', 'for', 'with', 'this', 'that', 'from'].includes(w));
  return new Set(words);
}

function computeSimilarity(textA: string, textB: string): number {
  const setA = getWords(textA);
  const setB = getWords(textB);
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const word of setA) {
    if (setB.has(word)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return intersection / union;
}
const activeOrchestrations = new Set<string>();

export class CEOAgent {
  async planGoal(goalDescription: string, projectId?: string, missionId?: string, existingGoalId?: string): Promise<WorkflowTemplate> {
    const goalId = existingGoalId || randomUUID();
    const requestId = `req_${randomUUID().split('-')[0]}`;
    const orchestrationId = `orch_${randomUUID().split('-')[0]}`;
    console.log(`[CEO] Orchestrating goal ${goalId}. [REQUEST] ${requestId} [ORCHESTRATION] ${orchestrationId}`);
    const lockKey = projectId || "default_project";
    if (activeOrchestrations.has(lockKey)) {
      throw new OrchestrationError("An orchestration is already in progress for this project. Please wait.", "ORCHESTRATION_LOCKED", false, requestId, orchestrationId);
    }

    activeOrchestrations.add(lockKey);
    try {
      if (!goalDescription || !goalDescription.trim()) {
        throw new OrchestrationError("Goal description cannot be empty.", "ORCHESTRATION_FAILED", false, requestId, orchestrationId);
      }

      let projectContext = "None";
      let missionContext = "None";

      if (projectId) {
        const proj = await ProjectModel.findOne({ id: projectId }).lean();
        if (proj) projectContext = proj.name;
      }

      if (missionId) {
        const miss = await MissionModel.findOne({ id: missionId }).lean();
        if (miss) missionContext = miss.description;
      }

      await eventEngine.publish({
        type: "GOAL_CREATED",
        payload: { goalId, description: goalDescription, projectId, missionId }
      });

      // 1. Create Goal record only if it's new
      if (!existingGoalId) {
        await GoalModel.create({
          id: goalId,
          projectId: projectId || null,
          description: goalDescription,
          status: 'pending',
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }

      await eventEngine.publish({
        type: "GOAL_ANALYZED",
        payload: { goalId, status: "Understood objective and constraints" }
      });

      const provider = llmFactory.getProvider("nvidia");
      let apiKey;
      let ceoRecord = null;
      if (projectId) {
        ceoRecord = await AgentModel.findOne({ projectId, isDefault: true }).lean()
          || await AgentModel.findOne({ projectId, role: 'Chief Executive Officer' }).lean();
      }
      if (!ceoRecord) {
        ceoRecord = await AgentModel.findOne({ isDefault: true }).lean();
      }
      if (ceoRecord && ceoRecord.adapterConfig) {
        try {
          const cfg = JSON.parse(ceoRecord.adapterConfig);
          apiKey = cfg.apiKey;
        } catch (e) { }
      }

      if (!apiKey && !provider.isConfigured() && provider.name !== "mock") {
        throw new OrchestrationError("NVIDIA_API_KEY is missing. Please configure it in the Agents tab or environment variables.", "LLM_AUTHENTICATION_ERROR", false, requestId, orchestrationId);
      }

      const ceoId = ceoRecord?.id || "ceo-default-id";

      // 2. Persist USER -> CEO Message
      await MessageModel.create({
        id: randomUUID(),
        projectId: projectId || null,
        goalId: goalId,
        agentId: ceoId,
        sender: "USER",
        recipient: "CEO",
        role: "user",
        content: goalDescription,
        createdAt: new Date()
      });

      // Fetch existing C-Suite agents for this project
      const existingAgents = await agentService.listAgents();
      const existingCSuiteAgents = existingAgents.filter((a: any) => a.projectId === projectId && a.type === "CSUITE_AGENT");
      const availableRoles = existingCSuiteAgents.map((a: any) => a.role).join(", ") || "No C-Suite agents provisioned";

      const prompt = buildCeoPrompt(projectContext, missionContext, goalDescription, availableRoles);
      const plan = await provider.analyzeGoal(prompt, apiKey, {
        projectId,
        goalId,
        agentId: ceoId,
        operation: "CEO_GOAL_ANALYSIS"
      });

      const req = detectRequestedRole(goalDescription);
      const hasExistingCSuite = existingCSuiteAgents.length > 0;
      if (hasExistingCSuite && req.isAgentCreation) {
        const hasRequestedRole = (plan.cSuiteLeaders || []).some(
          (l: any) => l.role.toLowerCase() === req.role.toLowerCase() || l.name.toLowerCase().includes(req.role.toLowerCase())
        );
        if (!hasRequestedRole) {
          console.log(`[CEO] Synthesizing requested agent '${req.role}' into plan as it was omitted by LLM`);
          plan.cSuiteLeaders = plan.cSuiteLeaders || [];
          plan.cSuiteLeaders.unshift({
            role: req.role,
            name: req.fullName,
            reasoning: `Directly created and onboarded per user directive: "${goalDescription}"`,
            capabilities: getStandardCapabilitiesForRole(req.role),
            responsibility: `Oversee ${req.fullName} strategy and operations.`,
            systemPrompt: `You are the ${req.fullName} responsible for leading domain operations.`,
            priority: "required",
            tasks: [
              {
                title: `Establish ${req.fullName} Strategy and Roadmap`,
                description: `Define initial objectives, functional strategy, and operating model for the ${req.fullName} domain.`,
                type: "PROJECT_TASK",
                dependencies: []
              },
              {
                title: `Orchestrate ${req.role} Specialist Team`,
                description: `Identify domain sub-specialists and coordinate sub-agents required under ${req.role}.`,
                type: "ORCHESTRATION_TASK",
                dependencies: []
              }
            ]
          });
        }
      }

      // Guarantee that every C-Suite leader has at least one ORCHESTRATION_TASK so sub-agents can be spawned
      for (const leader of plan.cSuiteLeaders || []) {
        if (!leader.tasks) leader.tasks = [];
        const hasOrchTask = leader.tasks.some((t: any) => t.type === "ORCHESTRATION_TASK");
        if (!hasOrchTask) {
          leader.tasks.push({
            title: `Orchestrate ${leader.name || leader.role} Specialist Team`,
            description: `Recruit, direct, and coordinate 3rd-layer sub-agent specialist workforce under the ${leader.name || leader.role}.`,
            type: "ORCHESTRATION_TASK",
            dependencies: []
          });
        }
      }

      // 3. Persist CEO -> USER Message
      const ceoAnalysisText = `I've analyzed the request against the project mission.\n\nAnalysis: ${plan.analysis?.summary || "Complete"}\n\nAssigned C-Suite Leaders:\n${(plan.cSuiteLeaders || []).map(a => `- ${a.role} (${a.name}): ${a.reasoning}`).join('\n')}`;
      await MessageModel.create({
        id: randomUUID(),
        projectId: projectId || null,
        goalId: goalId,
        agentId: ceoId,
        sender: "CEO",
        recipient: "USER",
        role: "assistant",
        content: ceoAnalysisText,
        createdAt: new Date()
      });

      await eventEngine.publish({
        type: "AGENT_RECOMMENDATIONS_GENERATED",
        payload: { goalId, recommendations: (plan.cSuiteLeaders || []).map(a => ({ agentRole: a.role, reason: a.reasoning })) }
      });

      await eventEngine.publish({
        type: "C_SUITE_SELECTED",
        payload: { goalId, selected: (plan.cSuiteLeaders || []).map(a => a.role) }
      });

      const allTasks: any[] = [];
      const executivesList: any[] = [];
      const provisionedAgents = new Map<string, string>(); // role to ID

      for (const leader of plan.cSuiteLeaders || []) {
        const finalRole = leader.role;
        const normalizedRole = finalRole.toLowerCase().replace(/[^a-z0-9]/g, '-');
        const identityKey = `proj:${projectId || 'global'}:parent:${ceoId}:role:${normalizedRole}`;

        let leaderId = ceoId;

        console.log(`[AGENT] Checking existing C-Suite agent (identityKey: ${identityKey})`);

        // Pass identityKey to createAgent, it handles deduplication natively!
        const newOrExistingAgent = await agentService.createAgent({
          identityKey,
          projectId: projectId || undefined,
          name: leader.name || finalRole,
          role: finalRole,
          type: "CSUITE_AGENT",
          isDefault: false,
          adapterType: "nvidia",
          status: "ready",
          parentAgentId: ceoId,
          systemInstructions: `You are the ${finalRole}. Your primary responsibility is to bring your deep domain expertise to the execution of your assigned tasks. You report directly to the CEO.`,
          capabilities: leader.capabilities && Array.isArray(leader.capabilities) && leader.capabilities.length > 0 ? leader.capabilities : ["leadership", "strategy"]
        });

        leaderId = newOrExistingAgent.id;
        leader.name = newOrExistingAgent.name; // Use existing provisioned name if it was deduplicated

        provisionedAgents.set(finalRole, leaderId);

        executivesList.push({
          name: leader.name,
          role: finalRole,
          capabilities: leader.capabilities && Array.isArray(leader.capabilities) && leader.capabilities.length > 0 ? leader.capabilities : ["leadership", "strategy"],
          reason: leader.reasoning,
          id: leaderId
        });
      }

      // Fetch existing tasks to prevent duplication and overlapping
      const existingTasks = await TaskModel.find({ goalId }).lean();
      const mutableExistingTasks = Array.isArray(existingTasks) ? [...existingTasks] : [];

      // Process tasks for C-Suite leaders
      for (const leader of plan.cSuiteLeaders || []) {
        const agentId = provisionedAgents.get(leader.role) || ceoId;

        for (const task of leader.tasks || []) {
          // Check for exact existing ID or semantic overlap
          const proposedSig = `${task.title} ${task.description || ""}`;

          let matchedExistingTask = null;

          for (const existing of mutableExistingTasks) {
            // First check if assigned agent matches (to scope the similarity check)
            if (existing.assigneeAgentId !== agentId) continue;

            const existingSig = `${existing.title} ${existing.description || ""}`;
            const similarity = computeSimilarity(proposedSig, existingSig);

            // Threshold for semantic overlap
            if (similarity > 0.6) {
              matchedExistingTask = existing;
              break;
            }
          }

          let finalTaskId = "";

          if (matchedExistingTask) {
            console.log(`[VALIDATION] Reusing existing task '${matchedExistingTask.title}' instead of creating duplicate '${task.title}'`);
            finalTaskId = matchedExistingTask.id;

            // Update dependencies if needed (merge them)
            const existingDeps = JSON.parse(matchedExistingTask.dependencies || "[]");
            const newDeps = [...new Set([...existingDeps, ...(task.dependencies || [])])];

            await TaskModel.updateOne(
              { id: finalTaskId },
              { $set: { dependencies: JSON.stringify(newDeps), type: task.type || "PROJECT_TASK", updatedAt: new Date() } }
            );

            allTasks.push({
              ...task, // use the new generated metadata
              id: finalTaskId,
              assignedAgent: leader.role,
              assigneeAgentId: agentId,
              priority: leader.priority || "required",
              expectedOutput: "Complete the defined objective.",
              status: matchedExistingTask.status // Preserve existing status
            });

          } else {
            finalTaskId = randomUUID();

            const normalizedTitle = task.title.toLowerCase().replace(/[^a-z0-9]/g, '-');
            const taskIdentityKey = `proj:${projectId || 'global'}:agent:${agentId}:type:${task.type || 'PROJECT_TASK'}:title:${normalizedTitle}`;

            await TaskModel.create({
              id: finalTaskId,
              identityKey: taskIdentityKey,
              projectId: projectId || null,
              goalId: goalId,
              title: task.title,
              description: task.description || "",
              type: task.type || "PROJECT_TASK",
              assigneeAgentId: agentId,
              dependencies: JSON.stringify(task.dependencies || []),
              requiredCapabilities: JSON.stringify(leader.capabilities || []),
              status: 'pending',
              createdAt: new Date(),
              updatedAt: new Date()
            });

            allTasks.push({
              ...task,
              id: finalTaskId,
              assignedAgent: leader.role,
              assigneeAgentId: agentId,
              priority: leader.priority || "required",
              expectedOutput: "Complete the defined objective."
            });

            // Add to mutableExistingTasks to prevent duplicates *within* the same generation run
            mutableExistingTasks.push({
              id: finalTaskId,
              projectId: projectId || null,
              goalId: goalId,
              workflowId: null,
              parentId: null,
              title: task.title,
              description: task.description || "",
              status: "pending",
              assigneeAgentId: agentId,
              requiredCapabilities: JSON.stringify(leader.capabilities || []),
              dependencies: JSON.stringify(task.dependencies || []),
              createdAt: new Date(),
              updatedAt: new Date(),
              startedAt: null,
              completedAt: null
            });
          }

          // Register capabilities if any
          for (const capName of (leader.capabilities || [])) {
            const existing = await capabilityRegistry.getCapability(capName);
            if (!existing) {
              await capabilityRegistry.registerCapability({
                name: capName,
                description: `Dynamically identified capability: ${capName}`,
                inputSchema: { type: "object", properties: { input: { type: "string" } } }
              });
            }
          }
        }
      }

      await eventEngine.publish({
        type: "PLAN_CREATED",
        payload: { goalId, tasks: allTasks }
      });

      return {
        projectId,
        goalId,
        agents: executivesList, // Pass dynamic agents list to UI
        tasks: allTasks,
        requiredCapabilities: executivesList.flatMap((e: any) => e.capabilities)
      };

    } catch (err: any) {
      if (err instanceof OrchestrationError) {
        if (!err.requestId) err.requestId = requestId;
        if (!err.orchestrationId) err.orchestrationId = orchestrationId;
      }

      console.error(`[ORCHESTRATION] Failed. [REQUEST] ${requestId} [ORCHESTRATION] ${orchestrationId}`, err.message);

      await eventEngine.publish({
        type: "ORCHESTRATION_FAILED",
        payload: { goalId, error: err.message || "Unknown orchestration error" }
      });

      if (!(err instanceof OrchestrationError)) {
        throw new OrchestrationError(err.message || "Unknown orchestration error", "INTERNAL_SERVER_ERROR", false, requestId, orchestrationId);
      }
      throw err;
    } finally {
      activeOrchestrations.delete(projectId || "default_project");
    }
  }
}

export const ceoAgent = new CEOAgent();
