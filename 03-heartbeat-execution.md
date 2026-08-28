# 3. Heartbeat & Execution System Analysis

## Components Identified

### 1. Heartbeat Core
- **File path:** `server/src/services/heartbeat.ts`
- **Responsibility:** Wakes agents on a schedule, checks budget, resolves workspace, and invokes adapters.
- **Flow:** Trigger (cron/event) -> Wake-up -> Context Assembly -> Adapter Invocation -> Tool Execution -> State Update -> Sleep.
- **Reusability:** REFACTOR. This is the engine of the orchestrator. However, it is monolithic. In a Universal Framework, this should be event-driven rather than strictly polling.

### 2. Heartbeat Database State
- **File path:** `packages/db/src/schema/heartbeat_runs.ts`
- **Responsibility:** Tracks execution state (running, failed, paused).
- **Reusability:** REUSE. Excellent for tracking orchestration health.

### 3. Issue Wakeups
- **File path:** `server/src/services/issue-assignment-wakeup.ts`
- **Responsibility:** Event-driven trigger that immediately wakes an agent when assigned a new task, bypassing the cron delay.
- **Reusability:** REUSE. Vital for responsive dynamic orchestration.
