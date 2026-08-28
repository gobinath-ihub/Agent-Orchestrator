# Monitoring & Governance Component

## Original Paperclip Location
`server/src/services/activity.ts`
`server/src/services/budgets.ts`
`server/src/services/costs.ts`
`server/src/services/approvals.ts`

## Extracted Files
- `server/src/services/activity.ts`
- `server/src/services/budgets.ts`
- `server/src/services/costs.ts`
- `server/src/services/approvals.ts`

## Purpose
Maintains system safety. Tracks all activity for an audit log. Tracks token spend (costs) and enforces hard stops (budgets). Requires human sign-off for critical actions (approvals).

## Internal Dependencies
- Core services heavily intertwine with DB schemas for logging.

## External Dependencies
- Drizzle ORM

## Paperclip Dependencies
Coupled with Paperclip's company billing and organization boundaries.

## Reusability
REUSE

## Required Refactoring
The logic is great, but `approvals.ts` needs to be made optional for fully autonomous agents.

## Target Framework Location
`core/execution/governance/`
