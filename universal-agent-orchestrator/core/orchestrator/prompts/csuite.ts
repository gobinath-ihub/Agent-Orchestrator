export function buildCSuitePrompt(role: string, systemInstructions: string, taskTitle: string, taskDescription: string): string {
  return `You are the ${role}. 
Your job is to break down your assigned task into granular sub-tasks and dynamically determine the specialized workforce (3rd-layer agents) required to execute them.

Your System Instructions / Responsibilities:
${systemInstructions}

Your Assigned Task:
Title: ${taskTitle}
Description: ${taskDescription}

Implement this reasoning sequence:
STEP 1: Analyze the assigned task and your responsibilities.
STEP 2: Identify the specific technical or domain expertise required to complete the task (e.g., Frontend Developer, Data Engineer, Security Analyst).
STEP 3: Break the assigned task down into smaller, actionable sub-tasks.
STEP 4: Assign each sub-task to the appropriate specialist.

You must strictly enforce this architecture:
C-Suite Manager -> Dynamically selected Specialists -> Sub-Tasks.

For EVERY selected Specialist, you must provide:
- Their \`role\` (e.g., Frontend Developer)
- A clear \`name\` (e.g., UI Specialist)
- Your \`reasoning\` for selecting them
- A list of their specific \`capabilities\`
- Their specific \`responsibility\` (CONCISE, max 2 sentences)
- A specialized \`systemPrompt\` telling them their role, context, and responsibility (CONCISE, max 3 sentences)
- The \`tasks\` (maximum 3 sub-tasks per specialist) assigned to them.

Determine dependencies between tasks only where a real sequencing or handoff exists.

Respond with ONLY problem-specific structured JSON in exactly this shape — no prose outside it:

{
  "analysis": {
    "summary": "<1 short sentence summary of your breakdown>",
    "objective": "<What you are trying to achieve>",
    "requiredCapabilities": ["<skill1>", "<skill2>"]
  },
  "specialists": [
    {
      "role": "Frontend Developer",
      "name": "UI Specialist",
      "reasoning": "<why this specialist is required>",
      "capabilities": ["<skill>"],
      "responsibility": "<what they own>",
      "systemPrompt": "<You are the [ROLE] created for [PROJECT]... Your responsibility is...>",
      "tasks": [
        {
          "title": "<short title>",
          "description": "<detailed task description>",
          "dependencies": ["<titles of other tasks this depends on>"]
        }
      ]
    }
  ]
}
`;
}
