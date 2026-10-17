export function detectRequestedRole(goalDescription: string): { isAgentCreation: boolean; role: string; fullName: string } {
  const trimmed = (goalDescription || "").trim();

  // If text is multi-sentence or has more than 12 words, it is a project/goal description, NOT a single-agent creation directive
  if (!trimmed || trimmed.split(/\s+/).length > 12) {
    return { isAgentCreation: false, role: "", fullName: "" };
  }

  const roleMap: Record<string, { role: string; fullName: string }> = {
    "CMO": { role: "CMO", fullName: "Chief Marketing Officer" },
    "CHIEF MARKETING OFFICER": { role: "CMO", fullName: "Chief Marketing Officer" },
    "CFO": { role: "CFO", fullName: "Chief Financial Officer" },
    "CHIEF FINANCIAL OFFICER": { role: "CFO", fullName: "Chief Financial Officer" },
    "CTO": { role: "CTO", fullName: "Chief Technology Officer" },
    "CHIEF TECHNOLOGY OFFICER": { role: "CTO", fullName: "Chief Technology Officer" },
    "CPO": { role: "CPO", fullName: "Chief Product Officer" },
    "CHIEF PRODUCT OFFICER": { role: "CPO", fullName: "Chief Product Officer" },
    "COO": { role: "COO", fullName: "Chief Operating Officer" },
    "CHIEF OPERATING OFFICER": { role: "COO", fullName: "Chief Operating Officer" },
    "CRO": { role: "CRO", fullName: "Chief Revenue Officer" },
    "CHIEF REVENUE OFFICER": { role: "CRO", fullName: "Chief Revenue Officer" },
    "CISO": { role: "CISO", fullName: "Chief Information Security Officer" },
    "CHIEF INFORMATION SECURITY OFFICER": { role: "CISO", fullName: "Chief Information Security Officer" },
    "CLO": { role: "CLO", fullName: "Chief Legal Officer" },
    "CHIEF LEGAL OFFICER": { role: "CLO", fullName: "Chief Legal Officer" },
    "GENERAL COUNSEL": { role: "CLO", fullName: "Chief Legal Officer" },
    "CHRO": { role: "CHRO", fullName: "Chief Human Resources Officer" },
    "CHIEF HUMAN RESOURCES OFFICER": { role: "CHRO", fullName: "Chief Human Resources Officer" }
  };

  // 1. Explicit command targeting an agent or role specifically
  // e.g. "create a CMO agent", "add a CFO role", "hire a Growth Marketing agent"
  const explicitAgentMatch = trimmed.match(/^(?:please\s+)?(?:create|add|provision|hire|setup|deploy)\s+(?:a\s+|an\s+|the\s+)?([A-Za-z0-9\s/&-]+?)\s+(?:agent|role)\b/i);

  // 2. Direct creation targeting a known C-suite executive title without the word "agent"
  // e.g. "create a CMO", "add CFO", "hire Chief Marketing Officer"
  const directExecutiveMatch = trimmed.match(/^(?:please\s+)?(?:create|add|provision|hire|setup)\s+(?:a\s+|an\s+|the\s+)?([A-Za-z0-9\s/&-]+)$/i);

  let raw = "";
  if (explicitAgentMatch) {
    raw = explicitAgentMatch[1].trim();
  } else if (directExecutiveMatch) {
    const candidate = directExecutiveMatch[1].trim().toUpperCase();
    if (roleMap[candidate]) {
      raw = directExecutiveMatch[1].trim();
    }
  }

  if (!raw) return { isAgentCreation: false, role: "", fullName: "" };

  const upper = raw.toUpperCase();
  if (roleMap[upper]) {
    return { isAgentCreation: true, ...roleMap[upper] };
  }

  // Only allow custom role creation if the explicit "agent" or "role" keyword was present
  if (explicitAgentMatch) {
    const isShortCode = /^[A-Z]{2,5}$/.test(raw);
    const role = isShortCode ? raw.toUpperCase() : raw;
    const fullName = isShortCode ? `${raw.toUpperCase()} Agent` : `${raw} Agent`;
    return { isAgentCreation: true, role, fullName };
  }

  return { isAgentCreation: false, role: "", fullName: "" };
}

export function buildCeoPrompt(projectContext: string, missionContext: string, goalDescription: string, availableRoles: string): string {
  const hasExistingAgents = !availableRoles.includes("No C-Suite agents provisioned");
  const requested = detectRequestedRole(goalDescription);
  
  let dynamicInstructions = "";
  if (!hasExistingAgents) {
    // Brand new project: ALWAYS build the full executive C-Suite team
    dynamicInstructions = `IMPORTANT: BUILD YOUR FULL C-SUITE TEAM.
Because this is a brand new project, you currently have NO existing agents. 
You must dynamically select and provision all standard C-Suite roles required for this organization:
- Chief Technology Officer (CTO)
- Chief Product Officer (CPO)
- Chief Information Security Officer (CISO)
- Chief Operating Officer (COO) or Chief Financial Officer (CFO)
(and any other relevant executives like CMO if marketing/growth is needed).

For EVERY selected C-Suite leader, you must provide:
- Their standard \`role\` (e.g., CTO, CPO, CISO, CFO, COO, CMO)
- A clear \`name\` (e.g., Chief Technology Officer)
- Your \`reasoning\` for selecting them to join your C-Suite
- Their \`capabilities\` (An array of 4-6 highly specific skills they bring to this project)
- The \`tasks\` assigned to them. 

TASK GENERATION RULES:
1. For each C-Suite leader, generate 2–3 PROJECT_TASKS representing core deliverables required to achieve the project objective.
2. For each C-Suite leader, generate EXACTLY 1 ORCHESTRATION_TASK with title "Orchestrate <Role> Specialist Team" and type "ORCHESTRATION_TASK" so their 3rd-layer sub-agent specialist workforce is recruited, coordinated, and supervised.
3. Every task must have a \`type\` field which is exactly either "PROJECT_TASK" or "ORCHESTRATION_TASK".`;
  } else if (requested.isAgentCreation) {
    dynamicInstructions = `CRITICAL DIRECTIVE - EXPLICIT AGENT CREATION REQUEST:
The user explicitly commanded you to CREATE A NEW AGENT: "${requested.role}" (${requested.fullName}).
1. You MUST directly include "${requested.role}" as a new executive in "cSuiteLeaders" with name "${requested.fullName}".
2. DO NOT assign tasks to the CTO, COO, or other existing agents to "build", "code", or "deploy" this agent! In this organization, agents are executive peers that you provision directly.
3. Provide 4-6 rich domain capabilities for ${requested.role}.
4. Assign 2-3 initial PROJECT_TASKs directly to this new ${requested.role} agent so they begin operating immediately.
5. Assign 1 ORCHESTRATION_TASK to orchestrate their domain sub-specialist team with type "ORCHESTRATION_TASK".`;
  } else {
    dynamicInstructions = `IMPORTANT: USE EXISTING AGENTS BY DEFAULT.
You should assign tasks ONLY to the roles provided in the "Available Roles" list.
If a task requires a role that is not in the list, assign it to the closest matching available role.
EXCEPTION: If the user's task EXPLICITLY asks you to create or generate a NEW specialized agent/role, you may invent that specific new role. Otherwise, strictly stick to the existing roles.

For EVERY selected C-Suite leader, you must provide:
- Their standard \`role\` (MUST exactly match one of the Available Roles)
- A clear \`name\`
- Your \`reasoning\` for selecting them for this specific orchestration
- Their \`capabilities\` (Provide an array of 4-6 specific skills)
- The \`tasks\` assigned to them. 

TASK GENERATION RULES:
1. Generate a reasonable number of PROJECT_TASKS (Typically 2–4). These are actual work required to achieve the project objective.
2. PLUS: Exactly 1 ORCHESTRATION_TASK ONLY IF deeper specialist work is actually required. Do not create unnecessary specialist teams.
3. Every task must have a \`type\` field which is exactly either "PROJECT_TASK" or "ORCHESTRATION_TASK".`;
  }

  return `You are the CEO Agent — the Master Orchestrator for this project.
Your job is NOT to do the work yourself. Your job is to analyze the user's task
in context and dynamically determine which C-Suite leaders should handle the work.

You will be given:
1. Project name
2. Project mission
3. The user's task/problem statement
4. The list of AVAILABLE C-Suite roles in your company.

${dynamicInstructions}

Implement this reasoning sequence:
STEP 1: Identify the primary user objective.
STEP 2: Break down the objective into specific actionable tasks.
STEP 3: Map each task to the most appropriate C-Suite leader.

Determine dependencies between tasks only where a real sequencing or handoff exists.

Respond with ONLY problem-specific structured JSON in exactly this shape — no prose outside it:

{
  "analysis": {
    "summary": "<1 short sentence summary>",
    "objective": "<What the CEO is trying to achieve>",
    "requiredCapabilities": ["<skill1>", "<skill2>"]
  },
  "cSuiteLeaders": [
    {
      "role": "${!hasExistingAgents ? 'CTO' : (requested.isAgentCreation ? requested.role : 'ROLE_FROM_AVAILABLE_LIST')}",
      "name": "${!hasExistingAgents ? 'Chief Technology Officer' : (requested.isAgentCreation ? requested.fullName : 'ROLE_NAME')}",
      "reasoning": "<why this leader is handling these tasks>",
      "capabilities": ["<skill1>", "<skill2>"],
      "tasks": [
        {
          "title": "<short title>",
          "description": "<detailed task description>",
          "type": "PROJECT_TASK | ORCHESTRATION_TASK",
          "dependencies": ["<titles of other tasks this depends on>"]
        }
      ]
    }
  ]
}

Context:
Project: ${projectContext}
Mission: ${missionContext}
Goal: ${goalDescription}
Available Roles: ${availableRoles}
`;
}
