# 6. API & Server Architecture Analysis

## Components Identified

### 1. REST Controllers & Routes
- **File path:** `server/src/routes/` (Inferred via structure)
- **Responsibility:** Provides HTTP endpoints for the UI and external triggers.
- **Architecture Flow:**
  ```text
  API (Express Routes)
   ↓
  Service (server/src/services/*.ts)
   ↓
  Database (Drizzle) / Orchestrator (Heartbeat)
  ```
- **Reusability:** REFACTOR. Standard Express patterns. A universal framework should probably expose generic gRPC or GraphQL for cross-domain flexibility, but Express REST is adequate.

### 2. Auth & Access Control
- **File path:** `server/src/services/authorization.ts`, `server/src/services/access.ts`
- **Responsibility:** Enforces Board vs Agent API key access, and company isolation.
- **Reusability:** REUSE. Crucial security component ensuring agents can't escalate privileges.
