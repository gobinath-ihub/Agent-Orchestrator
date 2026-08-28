# 7. Tool & Action Execution Analysis

## Components Identified

### 1. Tool Gateway & Dispatch
- **File path:** `server/src/services/tool-gateway.ts`, `server/src/services/tool-access.ts`
- **Responsibility:** Routes tool calls from agents to the appropriate handler, performing permission checks.
- **Reusability:** REUSE. This is a critical pattern for Universal Frameworks to prevent agents from running destructive tools without authorization.

### 2. Plugin & MCP Support
- **File path:** `server/src/services/plugin-tool-dispatcher.ts`, `server/src/services/mcp-http.ts`
- **Responsibility:** Exposes external tools to the agent runtime via Model Context Protocol (MCP).
- **Reusability:** REUSE. Using standard MCP makes the framework instantly compatible with hundreds of existing tools.

### 3. Native Orchestration Tools (Potential)
- **Status:** MISSING as direct LLM tools.
- Paperclip relies on UI triggers for `hire_agent` or `create_task`. To make dynamic agent orchestration fully autonomous, we need to wrap the `server/src/services/approvals.ts` and `server/src/services/issues.ts` endpoints into native MCP tools so the CEO agent can call `hire_agent()` natively.
