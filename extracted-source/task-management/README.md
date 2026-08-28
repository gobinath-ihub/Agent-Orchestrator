# Task Management Component

## Original Paperclip Location
`packages/db/src/schema/issues.ts`
`server/src/services/issues.ts`
`server/src/services/issue-tree-control.ts`
`server/src/services/issue-dependency-wakeups.ts`

## Extracted Files
- `packages/db/src/schema/issues.ts`
- `server/src/services/issues.ts`
- `server/src/services/issue-tree-control.ts`
- `server/src/services/issue-dependency-wakeups.ts`

## Purpose
Manages the lifecycle of atomic tasks (issues), including tracking status, parent-child task relationships (issue trees), dependencies, and assigning tasks to specific agents. Includes logic to wake up agents when a dependent task is completed.

## Internal Dependencies
- `server/src/services/issues.ts` -> `packages/db/src/schema/issues.ts`
- `server/src/services/issue-tree-control.ts` -> `server/src/services/issues.ts`

## External Dependencies
- Drizzle ORM
- Agent Services (to validate assignees)

## Paperclip Dependencies
Coupled to Paperclip's UI-centric concepts like "Inbox", "Labels", and "Documents". 

## Reusability
REFACTOR

## Required Refactoring
We must extract the pure Directed Acyclic Graph (DAG) logic (parent/child dependencies and status resolution) while dropping the UI-specific inbox state and label tracking.

## Target Framework Location
`core/execution/tasks/`
