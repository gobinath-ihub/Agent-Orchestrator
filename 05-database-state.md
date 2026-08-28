# 5. Database & State Management Analysis

## Components Identified

### 1. Core Schema Architecture
- **File path:** `packages/db/src/schema/index.ts`
- **Responsibility:** Exposes all tables for Drizzle ORM.
- **Relationships Model:**
  ```text
  Agent (agents.ts)
   ├── manager (self-referencing manager_id)
   ├── company (companies.ts)
   └── heartbeat_runs (heartbeat_runs.ts)

  Task/Issue (issues.ts)
   ├── parent_issue (issue_relations.ts)
   ├── assignee (agents.ts)
   └── status (status_cards.ts)
  ```
- **Reusability:** REUSE. The relational model mapped via Drizzle is robust.

### 2. State Progression
- **File path:** `packages/db/src/schema/status_cards.ts`, `server/src/services/status-cards.ts`
- **Responsibility:** Tracks the state machine of issues (Inbox, Active, Review, Done).
- **Reusability:** REFACTOR. Statuses in Paperclip are heavily oriented towards UI cards. A Universal Framework needs a simpler programmatic state machine (Pending, Running, Blocked, Done).
