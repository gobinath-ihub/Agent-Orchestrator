import express from 'express';
import cors from 'cors';
import { api } from './api';
import { initDb } from './storage/db';
import { randomUUID } from 'crypto';
import './core/execution/engine'; // load execution engine
import { capabilityRegistry } from './registry/capabilities';
import { llmFactory } from './llm';

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

// Initialize DB
initDb();
console.log("Database initialized.");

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
    const { description, projectId, missionId } = req.body;
    if (!description) return res.status(400).json({ error: "description is required" });
    const plan = await api.planGoal(description, projectId, missionId);
    res.json(plan);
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
    const { description } = req.body;
    if (!description) return res.status(400).json({ error: "description is required" });
    // Legacy support for direct execution
    const workflowTemplate = await api.planGoal(description);
    const workflow = await api.executePlan(workflowTemplate);
    res.json(workflow);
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

app.post('/api/agents/:id/chat', async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });
    
    const agent = await api.getAgent(id);
    if (!agent) return res.status(404).json({ error: "Agent not found" });

    try {
      const provider = llmFactory.getProvider(agent.adapterType || "mock");
      const systemPrompt = `You are ${agent.name}, the ${agent.role} of the project. \nYour instructions: ${agent.systemInstructions || ''}\nRespond to the user's message concisely in character.`;
      const reply = await provider.generateResponse(systemPrompt, message);
      res.json({ reply });
    } catch (e: any) {
      console.warn("LLM generation failed, falling back to mock reply:", e.message);
      res.json({ reply: `[Mock] I have received your message: "${message}". I will process this immediately.` });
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

app.listen(port, () => {
  console.log(`Orchestrator API listening on http://localhost:${port}`);
});
