# Agent Adapters Component

## Original Paperclip Location
`server/src/services/adapter-registry-bootstrap.ts`
`packages/adapters/claude-local/`

## Extracted Files
- `server/src/services/adapter-registry-bootstrap.ts`
- `packages/adapters/claude-local/src/index.ts`
- `packages/adapters/claude-local/package.json`

## Purpose
Connects the orchestration engine (Paperclip server) to the specific LLM runtimes (e.g., Claude, OpenClaw, Codex). It implements the interface required to invoke an agent with context and handle its responses or tool calls.

## Internal Dependencies
- `claude-local/src/index.ts` depends on the `adapter-utils` (not fully extracted, but referenced in `package.json`).

## External Dependencies
- Anthropic SDK (for `claude-local`)
- Paperclip shared types.

## Paperclip Dependencies
The input structure passed into the adapter is defined by Paperclip's internal `AgentRunContext` type.

## Reusability
REFACTOR

## Required Refactoring
The current adapters must be generalized into a `Universal Agent Adapter Interface`. This means standardizing the input context JSON and output JSON formats so any new agent framework can plug in without needing a bespoke adapter written into the core repo.

## Target Framework Location
`core/execution/adapters/`
