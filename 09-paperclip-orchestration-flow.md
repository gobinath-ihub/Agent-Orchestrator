# 09. Paperclip Orchestration Flow

## End-to-End Execution Trace

Here is the actual sequence of how Paperclip orchestrates an agent to do work, traced directly to the extracted source code:

```text
Goal (User Input)
 ↓
Task (Issue Creation)
 - Source: `packages/db/src/schema/issues.ts`
 - Source: `server/src/services/issues.ts`
 ↓
Agent Assignment
 - Source: `server/src/services/agent-assignability.ts`
 ↓
Heartbeat / Trigger
 - Source: `server/src/services/issue-assignment-wakeup.ts` (Immediate trigger)
 - Source: `server/src/services/heartbeat.ts` (Cron polling)
 ↓
Context Assembly
 - Source: `server/src/services/heartbeat.ts` (Gathers agent, issue, and tools)
 ↓
Agent Runtime / Adapter
 - Source: `server/src/services/adapter-registry-bootstrap.ts`
 - Source: `packages/adapters/claude-local/src/index.ts`
 ↓
Tool / Action Execution
 - Source: `server/src/services/tool-gateway.ts`
 - Source: `packages/db/src/schema/tool_access.ts` (Permission checks)
 ↓
Result
 - Source: Returned to Adapter from Gateway
 ↓
State Update
 - Source: `packages/db/src/schema/status_cards.ts`
 ↓
Activity / Monitoring
 - Source: `server/src/services/activity.ts` (Logs action)
 - Source: `server/src/services/costs.ts` (Deducts budget)
 ↓
Completion / Sleep
 - Source: `packages/db/src/schema/heartbeat_runs.ts` (Status marked as completed)
```
