# API Server Component

## Original Paperclip Location
`server/src/routes/agents.ts`
`server/src/routes/issues.ts`
`server/src/routes/index.ts`

## Extracted Files
- `server/src/routes/agents.ts`
- `server/src/routes/issues.ts`
- `server/src/routes/index.ts`

## Purpose
Express REST API routes exposing the orchestration engine to the frontend UI and to external agent triggers.

## Internal Dependencies
- Route definitions depend heavily on the services (e.g., `server/src/services/agents.ts`).

## External Dependencies
- Express.js
- Zod (for validation)

## Paperclip Dependencies
Coupled with Paperclip's API authentication and authorization (Board vs. Agent JWTs).

## Reusability
REFACTOR

## Required Refactoring
The API structure is standard, but a universal framework might be better served by a protocol-agnostic communication layer (like gRPC) between the orchestration backend and frontend.

## Target Framework Location
`api/`
