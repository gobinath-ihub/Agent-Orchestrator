# 1. Agent Management Analysis

## Components Identified

### 1. Database Schema
- **File path:** `packages/db/src/schema/agents.ts`
- **Responsibility:** Defines the Agent identity, including `name`, `role`, `budget`, and hierarchical relationship (`manager_id`).
- **Dependencies:** Drizzle ORM, shared company context.
- **Reusability:** REUSE. The tree-based org structure is perfect for orchestration.

### 2. Agent Services
- **File path:** `server/src/services/agents.ts`, `server/src/services/agent-assignability.ts`
- **Responsibility:** Core CRUD for agents, tracking which agents can be assigned tasks based on manager relationships.
- **How it communicates:** Interacts with the `issues.ts` (tasks) service to validate assignments.
- **Reusability:** REFACTOR. Highly tied to Paperclip's company ID constraints, but the manager-validation logic is structurally sound for our Universal Framework.

### 3. Agent Lifecycle & Hiring
- **File path:** `server/src/services/approvals.ts`, `server/src/services/hire-hook.ts`
- **Responsibility:** Orchestrates the `hire_agent` flow.
- **Reusability:** BUILD NEW. Paperclip forces human-in-the-loop (Board approval). A Universal Framework needs a dynamic factory where the CEO can autonomously spawn agents if the domain policy allows it.
