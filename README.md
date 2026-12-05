# Universal Agent Orchestrator

A full-stack multi-agent orchestration framework and architectural reference implementation extracted from and extending the Paperclip orchestration architecture. It enables hierarchical **CEO → C-Suite → Specialist** planning, dynamic agent creation, event-driven task execution, multi-provider LLM routing, real-time token telemetry, and an interactive React Flow dashboard.

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [Tech Stack](#tech-stack)
- [Prerequisites](#prerequisites)
- [Installation & Configuration](#installation--configuration)
- [Running the Project](#running-the-project)
- [Web UI & Workflows](#web-ui--workflows)
- [API Reference](#api-reference)
- [Testing & Utility Scripts](#testing--utility-scripts)
- [Architecture Analysis Docs](#architecture-analysis-docs)

---

## Overview

This repository contains two complementary parts:

1. **Universal Agent Orchestrator (`universal-agent-orchestrator/`)** — A working Node.js / TypeScript / MongoDB backend and React + Vite frontend where projects are initialized with a default **CEO** orchestrator agent, missions and goals are decomposed into multi-layer agent hierarchies, and users can inspect workflows and chat directly with agents in their workspaces.
2. **Paperclip Architecture Analysis & Extracted Source (`00-*.md` – `11-*.md`, `extracted-source/`)** — A structured breakdown of Paperclip's orchestration components, gap analysis, and extracted reference modules.

---

## Key Features

- **Hierarchical Multi-Agent Orchestration**:
  - Each project automatically provisions a default **CEO** (`type: "orchestrator"`, `isDefault: true`) agent.
  - Goals are analyzed by the CEO (`core/orchestrator/ceo.ts`), broken into C-Suite `ORCHESTRATION_TASK`s, and further decomposed by C-Suite agents (`core/orchestrator/csuite_orchestrator.ts`) into specialist `PROJECT_TASK`s.
- **Heartbeat & Event-Driven Execution**:
  - `HeartbeatRunner` (`core/orchestrator/runner.ts`) polls MongoDB every 2 seconds for `INITIALIZED` or `retrying` `OrchestrationRun` records.
  - `ExecutionEngine` (`core/execution/engine.ts`) listens on `EventEngine` (`TASK_ASSIGNED`, `TASK_DIRECT_EXECUTION`) and records `Execution` runs.
- **Dynamic Agent Factory & Capability Router**:
  - `AgentRouter` (`factory/router/index.ts`) matches task `requiredCapabilities` against available agents.
  - `DynamicAgentFactory` (`factory/builder/index.ts`) creates specialized agents on demand when no existing agent satisfies required capabilities.
- **Multi-Provider LLM Layer**:
  - Built-in provider factory (`llm/index.ts`) supporting:
    - **NVIDIA NIM** (`nvidia` — default, with multi-model failover across Nemotron 3.5 Super VL 120B, Nemotron 3.5 Lightning 30B, and Llama 3.2 11B Vision Instruct)
    - **Anthropic Claude** (`claude`)
    - **Google Gemini** (`gemini`)
    - **Mock Provider** (`mock`)
- **Real-Time Token Telemetry**:
  - `TokenTracker` (`core/tokens.ts`) tracks prompt, completion, and total tokens per project, model, and operation, with system-wide and project-scoped endpoints.
- **Governance & Budget Escalation**:
  - `ActivityLogService` and `GovernanceService` (`governance/index.ts`) track agent actions, deduct costs against `budgetMonthlyCents`, and emit `ESCALATION` events when budgets are exceeded.
- **Strict CORS & Dual-Port Listener**:
  - `server.ts` enforces an explicit origin allowlist (`DEFAULT_ALLOWED_ORIGINS` + `ALLOWED_ORIGINS`), disables credentials on public status endpoints (`/api/health`, `/api/status`), and binds a secondary listener on port `8000` alongside the primary port (`3000` by default).

---

## Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         React + Vite UI (ui/)                           │
│  OnboardingFlow ─▶ Dashboard (React Flow) ─▶ Agents / Tasks / Activity  │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ /api proxy
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Express API Server (server.ts)                       │
│                Primary :3000  |  Secondary :8000                        │
└──────┬─────────────────────────────┬──────────────────────────────┬─────┘
       │                             │                              │
       ▼                             ▼                              ▼
┌──────────────┐            ┌─────────────────┐            ┌──────────────┐
│  Orchestration│           │ HeartbeatRunner │            │ TokenTracker │
│  API (api/)  │───────────▶│  & CEO/C-Suite  │───────────▶│  & Governance│
└──────┬───────┘            └────────┬────────┘            └──────────────┘
       │                             │
       ▼                             ▼
┌──────────────────────────────────────────────┐
│   EventEngine & ExecutionEngine (core/)      │
│   AgentRouter & DynamicAgentFactory          │
└──────────────────────┬───────────────────────┘
                       │
       ┌───────────────┴───────────────┐
       ▼                               ▼
┌─────────────┐               ┌─────────────────┐
│ LLM Factory │               │ MongoDB /       │
│ NVIDIA /    │               │ Mongoose        │
│ Claude /    │               │ (storage/)      │
│ Gemini /    │               │                 │
│ Mock        │               │                 │
└─────────────┘               └─────────────────┘
```

---

## Repository Structure

```text
orchestration-framework-analysis/
├── package.json                        # Root scripts (dev / start -> universal-agent-orchestrator)
├── 00-master-analysis.md               # Master architectural analysis of Paperclip
├── 01-agent-management.md              # Agent registry & lifecycle analysis
├── 02-task-management.md               # Task DAG & dependency analysis
├── 03-heartbeat-execution.md           # Heartbeat loop analysis
├── 04-agent-adapters.md                # Adapter contract analysis
├── 05-database-state.md                # Schema & persistence analysis
├── 06-api-server.md                    # API routing analysis
├── 07-tool-execution.md                # Tool gateway & security analysis
├── 08-monitoring-governance.md         # Costs, budgets & audit logging analysis
├── 09-paperclip-orchestration-flow.md  # End-to-end orchestration flow notes
├── 10-reuse-vs-build.md                # Reuse vs. build decision matrix
├── 11-universal-framework-gap-analysis.md
├── extracted-source/                   # Reference Paperclip source modules
└── universal-agent-orchestrator/       # Main full-stack application
    ├── server.ts                       # Express API server & CORS configuration
    ├── CEO_INSTRUCTIONS.md             # Default system instructions for CEO agents
    ├── .env.example                    # Environment variable template
    ├── api/index.ts                    # OrchestrationAPI facade
    ├── adapters/                       # Agent runtime adapters (claude, nvidia, openai, contract)
    ├── core/
    │   ├── orchestrator/               # CEO, C-Suite orchestrator, HeartbeatRunner, prompts, errors
    │   ├── execution/                  # ExecutionEngine & EventEngine
    │   ├── tasks/                      # Task engine
    │   ├── workflows/                  # Workflow engine
    │   ├── context/                    # Context manager
    │   └── tokens.ts                   # Token usage tracking & historical backfill
    ├── factory/
    │   ├── builder/                    # DynamicAgentFactory
    │   └── router/                     # AgentRouter
    ├── governance/                     # ActivityLogService & GovernanceService
    ├── llm/                            # LLMProviderFactory & providers (nvidia, claude, gemini, mock)
    ├── registry/                       # AgentService, C-Suite presets, CapabilityRegistry
    ├── storage/                        # Mongoose connection (db.ts) & schemas (schema.ts)
    ├── tools/                          # Tool gateway
    ├── scripts/                        # DB maintenance, agent seeding & orchestration scripts
    ├── tests/e2e.ts                    # End-to-end orchestration test
    └── ui/                             # React 19 + Vite + Tailwind CSS + React Flow frontend
```

---

## Tech Stack

- **Backend**: Node.js, TypeScript (`tsx`), Express 5, Mongoose 9, Zod
- **Database**: MongoDB (default: `mongodb://localhost:27017/orchestrator`)
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, `@xyflow/react`, Axios, Lucide React
- **LLM Integrations**: NVIDIA NIM API (OpenAI-compatible chat completions), Anthropic SDK (`@anthropic-ai/sdk`), Google Gemini REST API

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** running locally on `localhost:27017` (or a reachable remote MongoDB instance configured via `MONGODB_URI`)
- At least one configured LLM API key (NVIDIA NIM is used by default for CEO/orchestration agents)

---

## Installation & Configuration

1. **Install dependencies** for the root, backend, and UI:

   ```bash
   npm install
   npm --prefix universal-agent-orchestrator install
   npm --prefix universal-agent-orchestrator/ui install
   ```

2. **Configure environment variables**:

   Copy `.env.example` to `.env` inside `universal-agent-orchestrator/`:

   ```bash
   cp universal-agent-orchestrator/.env.example universal-agent-orchestrator/.env
   ```

   Edit `universal-agent-orchestrator/.env`:

   | Variable | Required | Default | Description |
   | --- | --- | --- | --- |
   | `NVIDIA_API_KEY` | Recommended | — | NVIDIA NIM API key (primary provider for CEO & agents) |
   | `NVIDIA_MODEL` | No | `nvidia/nemotron-3.5-super-vl-120b-a12b` | Primary NVIDIA model (falls back across configured pool on 404/410) |
   | `NVIDIA_BASE_URL` | No | `https://integrate.api.nvidia.com/v1` | NVIDIA NIM API base URL |
   | `ANTHROPIC_API_KEY` | No | — | Anthropic API key for Claude agents/provider |
   | `ANTHROPIC_MODEL` | No | `claude-3-5-sonnet-20240620` | Claude model identifier |
   | `GEMINI_API_KEY` | No | — | Google Gemini API key |
   | `GEMINI_BASE_URL` | No | `https://generativelanguage.googleapis.com/v1beta` | Gemini API base URL |
   | `MONGODB_URI` | No | `mongodb://localhost:27017/orchestrator` | MongoDB connection string |
   | `PORT` | No | `3000` | Primary backend HTTP port (secondary listener attempts `8000`) |
   | `ALLOWED_ORIGINS` | No | — | Comma-separated extra CORS origins appended to default localhost origins |

3. **Ensure MongoDB is running**:

   On macOS with Homebrew:

   ```bash
   brew services start mongodb-community
   ```

---

## Running the Project

Start both the backend API server (`tsx watch server.ts`) and the Vite UI dev server concurrently from the repository root:

```bash
npm run dev
```

*(Equivalent to `npm start` or `npm --prefix universal-agent-orchestrator run dev`.)*

Once started:

- **Frontend UI**: `http://localhost:5173/` (if `5173` is already in use, Vite automatically picks the next available port such as `5174`)
- **Backend API**: `http://localhost:3000` (plus secondary listener on `http://localhost:8000` if free)
- **API Proxy**: Vite proxies `/api/*` requests directly to `http://localhost:3000` (configured in `universal-agent-orchestrator/ui/vite.config.ts`)

### Production UI Build

To type-check and build the frontend bundle:

```bash
npm --prefix universal-agent-orchestrator/ui run build
```

---

## Web UI & Workflows

1. **Onboarding Flow (`OnboardingFlow`)**: When no project is selected, the UI walks you through creating a **Project**, defining a **Mission**, submitting a **Goal**, and reviewing the **CEO Analysis & Plan** before launching execution.
2. **Dashboard (`/`)**: Displays an interactive `@xyflow/react` graph of agents and tasks, goal submission controls, project/system token consumption breakdowns (`K` / `M` scale), and status summaries.
3. **Agents (`/agents`) & Agent Workspace (`/workspace/:agentId`)**: Inspect registered agents, roles, capabilities, and chat directly with an individual agent (`/api/agents/:id/chat`).
4. **Tasks (`/tasks`) & Task Workspace (`/tasks/:taskId`)**: Track active tasks, dependencies, assignees, and interact within task-specific context.
5. **Activity (`/activity`)**: Live stream of orchestration events and executions.

---

## API Reference

All routes are served by `universal-agent-orchestrator/server.ts`:

### Health & Status
- `GET /api/health` — Server health, uptime, and timestamp
- `GET /api/status` — Alias for `/api/health`
- `GET /api/health/llm` — Checks whether the default `nvidia` LLM provider is configured

### Projects & Missions
- `GET /api/projects` — List all projects
- `POST /api/projects` — Create a project (`{ name }`) and auto-provision its default CEO agent
- `DELETE /api/projects/:id` — Delete a project and all associated records
- `GET /api/missions?projectId=...` — List missions for a project
- `POST /api/missions` — Create a mission (`{ projectId, description }`)

### Goals, Planning & Orchestration
- `GET /api/goals?projectId=...` — List goals
- `POST /api/goals` — Initialize an asynchronous `OrchestrationRun` (`{ description, projectId, missionId, existingGoalId }`) picked up by `HeartbeatRunner`
- `POST /api/plan` — Synchronously invoke CEO goal planning (`{ description, projectId, missionId, existingGoalId }`)
- `GET /api/orchestrate/:runId` — Fetch status of an `OrchestrationRun`
- `POST /api/execute` — Start a workflow from a planned `WorkflowTemplate` (`{ plan }`)
- `GET /api/workflows?projectId=...` — List workflows

### Tasks, Agents & Chat
- `GET /api/tasks?projectId=...` — List tasks
- `GET /api/tasks/:id` — Get task details
- `POST /api/tasks` — Create a task
- `GET /api/agents?projectId=...` — List agents
- `PUT /api/agents/:id` — Update an agent
- `DELETE /api/agents/:id` — Delete an agent
- `GET /api/messages?agentId=...&taskId=...` — Fetch message history
- `POST /api/messages` — Create a message
- `POST /api/agents/:id/chat` — Send a chat message (`{ message, taskId }`) to an agent using its configured LLM provider and project/task context

### Telemetry & Audit
- `GET /api/projects/:id/tokens` — Project-level token usage breakdown
- `GET /api/tokens/all` — Token stats across all projects
- `GET /api/tokens/system` — System-wide token consumption summary
- `GET /api/events?projectId=...` — List orchestration events
- `GET /api/executions?projectId=...` — List execution records

---

## Testing & Utility Scripts

Inside `universal-agent-orchestrator/`:

- **Run end-to-end orchestration test**:
  ```bash
  npx --prefix universal-agent-orchestrator tsx universal-agent-orchestrator/tests/e2e.ts
  ```
- **Run model/flow checks**:
  ```bash
  node universal-agent-orchestrator/test-models.js
  node universal-agent-orchestrator/test-flow.js
  ```
- **Lint UI**:
  ```bash
  npm --prefix universal-agent-orchestrator/ui run lint
  ```
- **Maintenance scripts** (`universal-agent-orchestrator/scripts/`): Includes utilities for inspecting agent counts (`count_agents.ts`), deduplicating agents (`deduplicate_agents.ts`), fixing adapters (`fix_adapters.ts`), and seeding specialists (`create_cred_specialists.ts`, `add_cfo_team.ts`).

---

## Architecture Analysis Docs

The root markdown files document how the framework evolved from Paperclip:

- [00-master-analysis.md](00-master-analysis.md) — High-level extraction & refactoring strategy
- [01-agent-management.md](01-agent-management.md) — Agent management & hierarchy
- [02-task-management.md](02-task-management.md) — Task DAG & dependencies
- [03-heartbeat-execution.md](03-heartbeat-execution.md) — Heartbeat loop & wakeups
- [04-agent-adapters.md](04-agent-adapters.md) — Universal adapter contract
- [05-database-state.md](05-database-state.md) — State persistence design
- [06-api-server.md](06-api-server.md) — REST API layer
- [07-tool-execution.md](07-tool-execution.md) — Tool gateway & permissions
- [08-monitoring-governance.md](08-monitoring-governance.md) — Cost tracking & escalations
- [09-paperclip-orchestration-flow.md](09-paperclip-orchestration-flow.md) — Orchestration flow breakdown
- [10-reuse-vs-build.md](10-reuse-vs-build.md) — Reuse vs. build evaluation
- [11-universal-framework-gap-analysis.md](11-universal-framework-gap-analysis.md) — Gap analysis
