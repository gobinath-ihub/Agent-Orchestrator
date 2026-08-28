# 11. Universal Framework Gap Analysis

Comparing Paperclip against the target: **Universal Dynamic Agent Orchestration Framework**.

### Universal Agent Contract
```text
Paperclip Capability: Hardcoded contexts (AgentRunContext)
        ↓
Existing / Partial / Missing: Missing
        ↓
Source Location: N/A
        ↓
Required Changes: Create a standardized JSON schema for agent capability input/outputs.
        ↓
Target Framework Component: core/execution/contract/
```

### Agent Registry
```text
Paperclip Capability: Database table
        ↓
Existing / Partial / Missing: Existing
        ↓
Source Location: packages/db/src/schema/agents.ts
        ↓
Required Changes: Remove Paperclip 'Company' multi-tenant constraints.
        ↓
Target Framework Component: core/execution/agents/
```

### Capability Registry
```text
Paperclip Capability: N/A
        ↓
Existing / Partial / Missing: Missing
        ↓
Source Location: N/A
        ↓
Required Changes: Build a system to register tools/skills an agent can possess.
        ↓
Target Framework Component: core/execution/registry/
```

### Dynamic Agent Factory
```text
Paperclip Capability: Human-in-loop `hire_agent`
        ↓
Existing / Partial / Missing: Partial
        ↓
Source Location: server/src/services/approvals.ts
        ↓
Required Changes: Expose the `hire_agent` logic natively as an LLM tool.
        ↓
Target Framework Component: core/execution/factory/
```

### Task Engine
```text
Paperclip Capability: Issue tracking
        ↓
Existing / Partial / Missing: Existing
        ↓
Source Location: server/src/services/issues.ts
        ↓
Required Changes: Strip UI-specific labels/inbox concepts to pure DAG logic.
        ↓
Target Framework Component: core/execution/tasks/
```

### Agent Adapter
```text
Paperclip Capability: Hardcoded per-model adapters
        ↓
Existing / Partial / Missing: Partial
        ↓
Source Location: packages/adapters/
        ↓
Required Changes: Create a Universal Agent Adapter interface that all runtimes must implement.
        ↓
Target Framework Component: core/execution/adapters/
```

### Heartbeat/Event Engine
```text
Paperclip Capability: PostgreSQL polling
        ↓
Existing / Partial / Missing: Existing
        ↓
Source Location: server/src/services/heartbeat.ts
        ↓
Required Changes: Abstract the loop away from Postgres-specific long-polling to a message queue or generic event loop.
        ↓
Target Framework Component: core/execution/heartbeat/
```
