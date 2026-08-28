# 4. Agent Adapters & Runtime Integration

## Components Identified

### 1. Adapter Registry & Interfaces
- **File path:** `server/src/services/adapter-registry-bootstrap.ts`, `server/src/services/built-in-agents.ts`
- **Responsibility:** Defines the contract between the Orchestration Core and the specific AI runtime.
- **Adapters Found:** `claude-local`, `codex-local`, `openclaw-gateway`, `gemini-local`, `grok-local`, `cursor-local`, `cursor-cloud`, `pi-local` (`packages/adapters/`)
- **Reusability:** REFACTOR. Paperclip's adapter system is heavily tied to its specific database models. For a Universal Framework, this needs to be decoupled into a pure interface (e.g., `invoke(context) -> output`).

### 2. Runtime Execution Boundaries
- **File path:** `server/src/services/workspace-runtime.ts`, `server/src/services/environment-runtime.ts`
- **Responsibility:** Injects secrets, mounts file systems, and runs the actual code/process (sandboxing).
- **Relationship:** Orchestration Core -> Agent Adapter -> Environment Runtime -> Model/Tool.
- **Reusability:** REUSE. The environment runtime management is excellent and highly necessary for safe execution.
