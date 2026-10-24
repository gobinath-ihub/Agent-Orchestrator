import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { api } from './api';
import { initDb } from './storage/db';
import { randomUUID } from 'crypto';
import './core/execution/engine'; // load execution engine
import { capabilityRegistry } from './registry/capabilities';
import { llmFactory } from './llm';
import { ProjectModel, MissionModel, TaskModel, GoalModel } from './storage/schema';
import { OrchestrationError } from './core/orchestrator/errors';
import { tokenTracker } from './core/tokens';

const app = express();
const port = process.env.PORT || 3000;

// Strict CORS allowlist to prevent arbitrary origin reflection (CWE-942 / RT-CORS-001)
const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:8000',
  'http://127.0.0.1:8000'
];

const envOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim()).filter(Boolean)
  : [];

const ALLOWED_ORIGINS = Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins]));

// Custom CORS middleware: never reflect arbitrary origins, disallow credentials on public endpoints
app.use((req, res, next) => {
  const origin = req.headers.origin as string | undefined;
  const isPublicStatus = req.path === '/api/status' || req.path === '/api/status/' || req.path === '/api/health';

  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('Access-Control-Max-Age', '600');

  // Validate origin
  if (origin) {
    if (ALLOWED_ORIGINS.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      // Disallow credentials on public endpoints
      if (!isPublicStatus) {
        res.setHeader('Access-Control-Allow-Credentials', 'true');
      } else {
        res.setHeader('Access-Control-Allow-Credentials', 'false');
      }
    } else {
      // Untrusted / Attacker origin (e.g. https://attacker.evil.com): NEVER reflect
      res.setHeader('Access-Control-Allow-Credentials', 'false');
      if (req.method === 'OPTIONS') {
        return res.status(403).json({ error: 'CORS policy: Origin not allowed' });
      }
    }
  } else if (!origin) {
    // Non-browser / server-to-server request
    if (isPublicStatus) {
      res.setHeader('Access-Control-Allow-Credentials', 'false');
    }
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

app.use(express.json());

// Public status and health endpoints
app.get(['/api/status', '/api/health'], (req, res) => {
  res.setHeader('Access-Control-Allow-Credentials', 'false');
  res.json({
    status: 'healthy',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Initialize DB
initDb();
console.log("Database initialized.");

import { heartbeatRunner } from './core/orchestrator/runner';
heartbeatRunner.start();

async function migrateExistingProjects() {
  try {
    const allProjects = await api.getProjects();
    for (const project of allProjects) {
      const existingCeos = await api.getAllAgents(project.id).then(agents => 
        agents.filter(a => a.isDefault === true || (a.name === 'CEO' && a.role === 'Chief Executive Officer'))
      );
      
      if (existingCeos.length === 0) {
        console.log(`[Migration] Creating missing CEO for project ${project.id} (${project.name})`);
        // Use the API layer to safely create it
        // However, api.createProject handles it now. But for existing, we manually inject:
        await require("./registry/agents").agentService.createAgent({
          projectId: project.id,
          name: "CEO",
          role: "Chief Executive Officer",
          type: "orchestrator",
          isDefault: true,
          adapterType: "nvidia",
          status: "ready",
          capabilities: ["orchestration", "planning"]
        });
      } else {
        // Just in case it existed but didn't have the new flags
        for (const ceo of existingCeos) {
          if (!ceo.isDefault || ceo.type !== 'orchestrator') {
             await require("./registry/agents").agentService.updateAgent(ceo.id, {
               isDefault: true,
               type: "orchestrator"
             });
          }
        }
      }
    }
    // Initialize real token tracking baseline for projects
    await tokenTracker.backfillHistoricalTokensIfEmpty();
  } catch (err) {
    console.error("Failed to migrate existing projects:", err);
  }
}
migrateExistingProjects();

// Health Checks
app.get('/api/health/llm', (req, res) => {
  try {
    const provider = llmFactory.getProvider("nvidia");
    res.json({ configured: provider.isConfigured(), provider: provider.name });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Projects
app.get('/api/projects', async (req, res) => {
  try {
    const projects = await api.getProjects();
    res.json(projects);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/projects', async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "name is required" });
    const project = await api.createProject(name);
    res.json(project);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/projects/:id', async (req, res) => {
  try {
    await api.deleteProject(req.params.id);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Real-time Token Tracking
app.get('/api/projects/:id/tokens', async (req, res) => {
  try {
    const stats = await tokenTracker.getProjectTokenStats(req.params.id);
    res.json(stats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/tokens/all', async (req, res) => {
  try {
    const allStats = await tokenTracker.getAllProjectsTokenStats();
    res.json(allStats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/tokens/system', async (req, res) => {
  try {
    const sysStats = await tokenTracker.getSystemWideTokenStats();
    res.json(sysStats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Missions
app.get('/api/missions', async (req, res) => {
  try {
    const { projectId } = req.query;
    if (!projectId) return res.status(400).json({ error: "projectId is required" });
    const missions = await api.getMissions(projectId as string);
    res.json(missions);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/missions', async (req, res) => {
  try {
    const { projectId, description } = req.body;
    if (!projectId || !description) return res.status(400).json({ error: "projectId and description are required" });
    const mission = await api.createMission(projectId, description);
    res.json(mission);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/goals', async (req, res) => {
  try {
    const { projectId } = req.query;
    const goals = await api.getGoals(projectId as string | undefined);
    res.json(goals);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/plan', async (req, res) => {
  try {
    const { description, projectId, missionId, existingGoalId } = req.body;
    if (!description) return res.status(400).json({ success: false, error: { message: "description is required" } });
    const runResult = await api.planGoal(description, projectId, missionId, existingGoalId);
    res.json(runResult);
  } catch (error: any) {
    if (error.name === "OrchestrationError") {
      let status = 500;
      switch (error.code) {
        case "LLM_PROVIDER_UNAVAILABLE": status = 503; break;
        case "LLM_RATE_LIMITED": status = 429; break;
        case "LLM_AUTHENTICATION_ERROR": status = 401; break;
        case "LLM_INVALID_RESPONSE": status = 422; break;
        case "ORCHESTRATION_TIMEOUT":
        case "LLM_TIMEOUT": status = 504; break;
        case "CONCURRENT_ORCHESTRATION": status = 409; break;
      }
      return res.status(status).json({
        success: false,
        error: {
          code: error.code,
          message: error.message,
          retryable: error.retryable,
          requestId: error.requestId,
          orchestrationId: error.orchestrationId
        }
      });
    }
    res.status(500).json({ success: false, error: { message: error.message, code: "INTERNAL_SERVER_ERROR" } });
  }
});

app.get('/api/orchestrate/:runId', async (req, res) => {
  try {
    const run = await api.getOrchestrationRun(req.params.runId);
    if (!run) return res.status(404).json({ error: "Run not found" });
    res.json(run);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/execute', async (req, res) => {
  try {
    const { plan } = req.body;
    if (!plan) return res.status(400).json({ error: "plan is required" });
    const workflow = await api.executePlan(plan);
    res.json(workflow);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/goals', async (req, res) => {
  try {
    const { description, projectId, missionId, existingGoalId } = req.body;
    if (!description) return res.status(400).json({ error: "description is required" });
    const runResult = await api.orchestrateGoal(description, projectId, missionId, existingGoalId);
    res.json(runResult);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Workflows
app.get('/api/workflows', async (req, res) => {
  try {
    const { projectId } = req.query;
    const workflows = await api.getWorkflows(projectId as string | undefined);
    res.json(workflows);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/tasks', async (req, res) => {
  try {
    const task = await api.createTask(req.body);
    res.json(task);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/tasks', async (req, res) => {
  try {
    const { projectId } = req.query;
    const tasks = await api.getAllTasks(projectId as string | undefined);
    res.json(tasks);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/tasks/:id', async (req, res) => {
  try {
    const task = await api.getTask(req.params.id);
    if (!task) return res.status(404).json({ error: "Not found" });
    res.json(task);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/agents', async (req, res) => {
  try {
    const { projectId } = req.query;
    const agents = await api.getAllAgents(projectId as string | undefined);
    res.json(agents);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/agents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const data = req.body;
    const updated = await api.updateAgent(id, data);
    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/agents/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await api.deleteAgent(id);
    res.json(result);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/messages', async (req, res) => {
  try {
    const { agentId, taskId } = req.query;
    if (!agentId) return res.status(400).json({ error: "agentId is required" });
    const messages = await api.getMessages(agentId as string, taskId as string | undefined);
    res.json(messages);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/messages', async (req, res) => {
  try {
    const msg = await api.createMessage(req.body);
    res.json(msg);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/agents/:id/chat', async (req, res) => {
  try {
    const { id } = req.params;
    const { message, taskId } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });
    
    const agent = await api.getAgent(id);
    if (!agent) return res.status(404).json({ error: "Agent not found" });

    // Persist user message
    await api.createMessage({
      projectId: agent.projectId || undefined,
      taskId: taskId,
      agentId: agent.id,
      sender: "USER",
      recipient: agent.role,
      role: "user",
      content: message
    });

    try {
      let apiKey;
      if (agent.adapterConfig) {
        try {
          const cfg = JSON.parse(agent.adapterConfig);
          apiKey = cfg.apiKey;
        } catch (e) {}
      }

      const provider = llmFactory.getProvider(agent.adapterType || "nvidia");
      
      // Fetch rich context
      let projectContext = "Unknown Project";
      let missionContext = "Unknown Mission";
      let taskContext = "";
      let goalContext = "";

      if (agent.projectId) {
        const proj = await ProjectModel.findOne({ id: agent.projectId }).lean();
        if (proj) projectContext = proj.name;
        
        const mission = await MissionModel.findOne({ projectId: agent.projectId }).lean();
        if (mission) missionContext = mission.description;
      }

      if (taskId) {
        const task = await TaskModel.findOne({ id: taskId }).lean();
        if (task) {
          taskContext = `\nASSIGNED TASK:\n${task.title}\n\nTASK DESCRIPTION:\n${task.description || ''}`;
          
          if (task.goalId) {
            const goal = await GoalModel.findOne({ id: task.goalId }).lean();
            if (goal) {
              goalContext = `\nORIGINAL USER REQUEST:\n${goal.description}\n\nCEO OBJECTIVE:\n${goal.description}\n`;
            }
          }
        }
      }

      // Fetch recent history
      const history = await api.getMessages(agent.id, taskId);
      const recentHistory = history.slice(-5).map(m => `${m.sender}: ${m.content}`).join('\n');
      
      const systemPrompt = `SYSTEM:
You are ${agent.name}, the ${agent.role} in a CEO-orchestrated multi-agent enterprise system.

ROLE:
${agent.role}

PROJECT:
${projectContext}

PROJECT MISSION:
${missionContext}

${goalContext}${taskContext}

Your Instructions: ${agent.systemInstructions || ''}

Respond to the user's message concisely in character, utilizing the context above.

CONVERSATION HISTORY:
${recentHistory}`;
      
      if (!provider.generateResponse) {
        throw new Error("Provider does not support chat generation");
      }
      
      const reply = await provider.generateResponse(systemPrompt, message, apiKey, {
        projectId: agent.projectId || undefined,
        taskId,
        agentId: agent.id,
        operation: "AGENT_CHAT"
      });
      
      // Persist agent reply
      await api.createMessage({
        projectId: agent.projectId || undefined,
        taskId: taskId,
        agentId: agent.id,
        sender: agent.role,
        recipient: "USER",
        role: "assistant",
        content: reply
      });
      
      res.json({ reply });
    } catch (e: any) {
      console.error("LLM generation failed:", e.message);
      // DO NOT FALL BACK TO MOCK - throw the real error to the frontend
      throw new Error(`Unable to reach the configured LLM provider: ${e.message}`);
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/events', async (req, res) => {
  try {
    const { projectId } = req.query;
    const events = await api.getEvents(projectId as string | undefined);
    res.json(events);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/executions', async (req, res) => {
  try {
    const { projectId } = req.query;
    const execs = await api.getExecutions(projectId as string | undefined);
    res.json(execs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

const server = app.listen(port, () => {
  console.log(`Orchestrator API listening on http://localhost:${port}`);
});
server.keepAliveTimeout = 300000;
server.headersTimeout = 305000;

// Dual listener: Also listen on port 8000 if primary port differs (for DAST / CI probe compatibility)
if (Number(port) !== 8000) {
  try {
    const secondaryServer = app.listen(8000, () => {
      console.log(`Orchestrator API secondary listener active on http://localhost:8000`);
    });
    secondaryServer.on('error', (err: any) => {
      if (err.code !== 'EADDRINUSE') {
        console.error('Secondary listener error on port 8000:', err.message);
      }
    });
  } catch {
    // Ignore if port 8000 is occupied
  }
}

