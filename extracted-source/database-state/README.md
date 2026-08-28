# Database & State Management Component

## Original Paperclip Location
`packages/db/src/schema/index.ts`
`packages/db/src/schema/status_cards.ts`
`packages/db/src/schema/activity_log.ts`

## Extracted Files
- `packages/db/src/schema/index.ts`
- `packages/db/src/schema/status_cards.ts`
- `packages/db/src/schema/activity_log.ts`

## Purpose
Provides the foundational relational tables (using Drizzle) to track the state of the system, including statuses for tasks and an immutable activity ledger.

## Internal Dependencies
None specific to this subset (they are schema definitions).

## External Dependencies
- Drizzle ORM

## Paperclip Dependencies
Tied to specific UI constructs (e.g. `status_cards.ts` manages kanban-like statuses).

## Reusability
PARTIAL

## Required Refactoring
The schemas are a good reference for table relationships, but they need to be generalized. `status_cards` should be refactored into generic `execution_status`.

## Target Framework Location
`core/execution/state/`
