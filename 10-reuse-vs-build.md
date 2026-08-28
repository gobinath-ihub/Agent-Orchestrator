# 10. Reuse vs Build Matrix

| Component | Exists? | Source Location | Extracted? | Decision | Target Framework |
| --------- | ------- | --------------- | ---------- | -------- | ---------------- |
| **Agent Management** | Yes | `packages/db/src/schema/agents.ts` | Yes | Refactor | `core/execution/agents/` |
| **Task Management** | Yes | `packages/db/src/schema/issues.ts` | Yes | Refactor | `core/execution/tasks/` |
| **Heartbeat** | Yes | `server/src/services/heartbeat.ts` | Yes | Refactor | `core/execution/heartbeat/` |
| **Agent Adapter** | Partial | `packages/adapters/` | Yes | Refactor | `core/execution/adapters/` |
| **Database** | Yes | `packages/db/src/schema/index.ts` | Yes | Reuse | `core/execution/state/` |
| **Tool Execution** | Yes | `server/src/services/tool-gateway.ts` | Yes | Reuse | `core/execution/tools/` |
| **Monitoring** | Yes | `server/src/services/activity.ts` | Yes | Reuse | `core/execution/governance/` |
| **Capability Registry** | No | N/A | No | Build New| `core/execution/registry/` |
| **Dynamic Agent Factory**| No | N/A | No | Build New| `core/execution/factory/` |
| **Workflow Engine** | Partial | `server/src/services/issue-tree-control.ts` | Yes | Refactor | `core/execution/workflow/` |
| **Context Manager** | Partial | `server/src/services/heartbeat.ts` | Yes | Refactor | `core/execution/context/` |
| **Universal Agent Contract**| No | N/A | No | Build New| `core/execution/contract/` |
