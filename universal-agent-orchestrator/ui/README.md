# Universal Dynamic Agent Orchestrator - UI

This is the control and visualization layer over the existing Universal Dynamic Agent Orchestrator. It provides a real-time dashboard to monitor goals, dynamic agents, DAG workflows, tasks, and system activity.

## Architecture

The UI is built as a separate React + Vite application that communicates with the Orchestration backend via REST API. 

- **Frontend**: React, TypeScript, Tailwind CSS, Vite, React Flow, Lucide Icons
- **Backend API Wrapper**: Express (runs on port `3000`) exposing the `OrchestrationAPI`
- **Orchestration Core**: The existing task, workflow, and event engines intact.

## Installation

```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd ui
npm install
```

## Running the Application

You need two terminal windows to run the full stack locally.

**1. Start the Backend API Server**
From the root directory (`universal-agent-orchestrator/`):
```bash
npx tsx server.ts
```
*(Runs on `http://localhost:3000`)*

**2. Start the UI Development Server**
From the `ui/` directory:
```bash
cd ui
npm run dev
```
*(Runs on `http://localhost:5173`)*

## How UI Communicates with Orchestrator

The UI does not interact with the database directly. It makes HTTP calls via `axios` to the `server.ts` Express application. 
The API server acts as a thin wrapper over the existing `api/index.ts` (the `OrchestrationAPI` instance).
- `POST /api/goals`: Invokes `api.startGoal()`
- `GET /api/tasks`, `GET /api/events`, etc.: Calls the newly added query wrappers in `api/index.ts`.

## Running the E2E Test

The UI wrapper does not break the existing backend validation. You can still run the E2E test from the root directory:

```bash
npx tsx tests/e2e.ts
```
Expected output should still say: `🎉 E2E Workflow Completed Successfully!`
