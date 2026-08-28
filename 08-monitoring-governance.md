# 8. Monitoring, Activity & Governance Analysis

## Components Identified

### 1. Activity & Audit Logs
- **File path:** `server/src/services/activity.ts`, `packages/db/src/schema/activity_log.ts`
- **Responsibility:** Immutable ledger of every action an agent takes (tool calls, task changes).
- **Reusability:** REUSE. Mandatory for any autonomous agent framework.

### 2. Budgets & Cost Controls
- **File path:** `server/src/services/budgets.ts`, `server/src/services/costs.ts`
- **Responsibility:** Tracks token/dollar consumption per agent and task, enforcing hard stops if over budget.
- **Reusability:** REUSE. Solves the "runaway loop" problem.

### 3. Governance (Approvals)
- **File path:** `server/src/services/approvals.ts`
- **Responsibility:** Human-in-the-loop gates for high-risk actions (hiring, spending).
- **Reusability:** REFACTOR. Needs to be optional. A Universal Framework should allow configurable trust levels (e.g., auto-approve hires if under $10 budget).
