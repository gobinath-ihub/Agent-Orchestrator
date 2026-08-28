# Heartbeat & Execution Component

## Original Paperclip Location
`packages/db/src/schema/heartbeat_runs.ts`
`server/src/services/heartbeat.ts`
`server/src/services/issue-assignment-wakeup.ts`
`server/src/services/hot-restart.ts`

## Extracted Files
- `packages/db/src/schema/heartbeat_runs.ts`
- `server/src/services/heartbeat.ts`
- `server/src/services/issue-assignment-wakeup.ts`
- `server/src/services/hot-restart.ts`

## Purpose
The core engine that powers agent autonomy. It pulls pending agents from the database on a schedule (or via immediate triggers like task assignment), gathers their context, and feeds them into the Agent Adapters. Handles crash recovery (hot restarts) and execution lifecycle tracking.

## Internal Dependencies
- `server/src/services/heartbeat.ts` -> `packages/db/src/schema/heartbeat_runs.ts`

## External Dependencies
- Drizzle ORM
- Budgets service (for pre-flight checks)
- Workspace resolution
- Adapter registry

## Paperclip Dependencies
Extremely tightly coupled to the Paperclip Postgres database polling mechanism and specific workspace setup routines.

## Reusability
PARTIAL

## Required Refactoring
The high-level logic (Check Budget -> Gather Context -> Invoke -> Sleep) is universal. However, the polling loop should be refactored into an abstract event-driven engine (e.g., Kafka, BullMQ, or an in-memory queue) rather than relying exclusively on PostgreSQL polling.

## Target Framework Location
`core/execution/heartbeat/`
