# Tool Execution Component

## Original Paperclip Location
`server/src/services/tool-gateway.ts`
`server/src/services/tool-access.ts`
`packages/db/src/schema/tool_access.ts`

## Extracted Files
- `server/src/services/tool-gateway.ts`
- `server/src/services/tool-access.ts`
- `packages/db/src/schema/tool_access.ts`

## Purpose
Provides a secure gateway for agents to invoke tools (functions) in the real world. It verifies if an agent has permission to use a tool before executing it.

## Internal Dependencies
- `tool-gateway.ts` depends on `tool-access.ts` to verify permissions before running.

## External Dependencies
- Drizzle ORM

## Paperclip Dependencies
None major. This is highly decoupled and well designed.

## Reusability
REUSE

## Required Refactoring
Minimal. The gateway pattern is exactly what a Universal Framework needs.

## Target Framework Location
`core/execution/tools/`
