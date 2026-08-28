# Agent Management Component

## Original Paperclip Location
`packages/db/src/schema/agents.ts`
`server/src/services/agents.ts`
`server/src/services/agent-assignability.ts`

## Extracted Files
- `packages/db/src/schema/agents.ts`
- `server/src/services/agents.ts`
- `server/src/services/agent-assignability.ts`

## Purpose
Provides the schema and core CRUD logic for agents, tracking their identity, roles, hierarchical structure (`manager_id`), and budgets. It also determines if a specific agent can be assigned a task based on this hierarchy.

## Internal Dependencies
- `server/src/services/agents.ts` -> `packages/db/src/schema/agents.ts`
- `server/src/services/agent-assignability.ts` -> `server/src/services/agents.ts`

## External Dependencies
- Drizzle ORM
- Company and Issue resolution services.

## Paperclip Dependencies
Tightly coupled to `Company` multi-tenant boundaries (all queries filter by `companyId`), which is specific to Paperclip.

## Reusability
REFACTOR

## Required Refactoring
The core logic of the tree hierarchy (`manager_id`) and capability checking is excellent, but we must remove the hardcoded `companyId` boundaries to make it a generic orchestration tree.

## Target Framework Location
`core/execution/agents/`
