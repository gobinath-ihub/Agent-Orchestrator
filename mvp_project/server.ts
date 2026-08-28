import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { ProblemBreakdownWorkflow } from "./workflows/problem-breakdown.js";
import { ProviderConfigManager } from "./llm/provider-config.js";
import { ProviderManager } from "./llm/provider-manager.js";
import { ContextStore } from "./orchestration/store.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, "public")));

const store = ContextStore.getInstance();

// --- Onboarding / Persistence Endpoints ---

app.post("/api/project", (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: "Project name is required" });
  const project = store.createProject(name, description);
  res.json(project);
});

app.get("/api/project/:id", (req, res) => {
  const project = store.getProject(req.params.id);
  if (!project) return res.status(404).json({ error: "Not found" });
  res.json(project);
});

app.post("/api/mission", (req, res) => {
  const { projectId, statement } = req.body;
  if (!projectId || !statement) return res.status(400).json({ error: "Missing parameters" });
  const mission = store.createMission(projectId, statement);
  res.json(mission);
});

app.get("/api/mission/:id", (req, res) => {
  const mission = store.getMission(req.params.id);
  if (!mission) return res.status(404).json({ error: "Not found" });
  res.json(mission);
});

// Generate Plan
app.post("/api/plan", async (req, res) => {
  try {
    const { projectId, missionId, goal } = req.body;
    if (!projectId || !missionId) return res.status(400).json({ error: "Missing context" });
    
    const project = store.getProject(projectId);
    const mission = store.getMission(missionId);
    
    if (!project || !mission) return res.status(404).json({ error: "Project or Mission not found" });

    const workflow = new ProblemBreakdownWorkflow();
    // Use goal if provided, otherwise default to mission statement
    const targetGoal = goal || mission.statement;
    const decision = await workflow.generatePlan(project, mission, targetGoal);
    
    const plan = store.savePlan(project.id, mission.id, targetGoal, decision);
    res.json(plan);
  } catch (err: any) {
    console.error("Error generating plan:", err);
    res.status(500).json({ error: err.message });
  }
});

// Execute Plan (SSE Endpoint)
app.get("/api/execute", async (req, res) => {
  const planId = req.query.planId as string;
  if (!planId) {
    res.status(400).json({ error: "Missing planId parameter" });
    return;
  }

  const plan = store.getPlan(planId);
  if (!plan) {
    res.status(404).json({ error: "Plan not found" });
    return;
  }

  const project = store.getProject(plan.projectId);
  const mission = store.getMission(plan.missionId);

  // Setup SSE
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive"
  });
  res.write("retry: 10000\n\n");

  const sendEvent = (event: string, data: any) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const keepAliveInterval = setInterval(() => {
    res.write(`:\n\n`); // SSE comment
  }, 15000);

  try {
    const workflow = new ProblemBreakdownWorkflow();
    
    workflow.on("progress", (data) => sendEvent("progress", data));

    const newEvents = [
      "Task Created", "CEO Analyzing", "Capabilities Identified", 
      "Executives Selected", "Tasks Created", "Subtasks Created", 
      "Assignments Completed", "assignments_created", "Agents Executing",
      "Results Returned", "CEO Consolidating", "Final Result"
    ];

    newEvents.forEach(evt => workflow.on(evt, (data) => sendEvent(evt, data)));

    const finalReport = await workflow.executePlan(plan.decision, project, mission, plan.goal);
    
    sendEvent("complete", { report: finalReport });

  } catch (err: any) {
    console.error("Error during execution:", err);
    sendEvent("error", { message: err.message || "An error occurred during execution." });
  } finally {
    clearInterval(keepAliveInterval);
    res.end();
  }
});


// --- LLM Settings Endpoints ---

app.get("/api/settings", (req, res) => {
  res.json(ProviderConfigManager.getInstance().getMaskedConfig());
});

app.post("/api/settings", (req, res) => {
  ProviderConfigManager.getInstance().updateRuntimeConfig(req.body);
  res.json({ success: true, config: ProviderConfigManager.getInstance().getMaskedConfig() });
});

app.get("/api/settings/models", async (req, res) => {
  try {
    const models = await ProviderManager.getInstance().getActiveProvider().listModels();
    res.json({ success: true, models });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post("/api/settings/test", async (req, res) => {
  try {
    const isHealthy = await ProviderManager.getInstance().getActiveProvider().healthCheck();
    res.json({ success: isHealthy });
  } catch (err: any) {
    res.json({ success: false, error: err.message });
  }
});

app.get("/api/settings/status", (req, res) => {
  res.json(ProviderManager.getInstance().getStatus());
});


const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`MVP Server is running at http://localhost:${PORT}`);
});
