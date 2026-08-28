# 2. Task & Issue Management Analysis

## Components Identified

### 1. Issue Data Model
- **File path:** `packages/db/src/schema/issues.ts`
- **Responsibility:** Represents tasks, tracking `assignee_id`, `status`, and `parent_issue_id`.
- **Reusability:** REUSE. The parent-child tree mapping (`issue_relations.ts`) accurately models subtask decomposition.

### 2. Issue Services
- **File path:** `server/src/services/issues.ts`, `server/src/services/issue-tree-control.ts`
- **Responsibility:** Task creation, state transitions, and dependency tracking.
- **Flow:** Goal -> Epic Issue -> Child Issue -> Agent Assignee.
- **Reusability:** REFACTOR. Current implementation is tightly coupled to Paperclip's inbox and label systems. We need the core graph logic, but separated from the UI-specifics.

### 3. Dependency Management
- **File path:** `server/src/services/issue-dependency-wakeups.ts`
- **Responsibility:** When a blocking task completes, it wakes up the agent waiting on the blocked task.
- **Reusability:** REUSE. This is a brilliant mechanism for async orchestration that we must extract.
