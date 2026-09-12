import {
  sqliteTable,
  text,
  integer,
  blob,
  index,
} from "drizzle-orm/sqlite-core";

// ==========================================
// Agent Registry
// ==========================================
export const agents = sqliteTable(
  "agents",
  {
    id: text("id").primaryKey(), // UUID
    projectId: text("project_id"),
    name: text("name").notNull(),
    role: text("role").notNull().default("general"),
    type: text("type").notNull().default("worker"), // orchestrator, worker, etc.
    isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
    status: text("status").notNull().default("idle"), // idle, busy, offline, paused
    reportsTo: text("reports_to"), // Manager Agent ID
    capabilities: text("capabilities"), // JSON array of capability IDs
    adapterType: text("adapter_type").notNull(), // e.g. claude, openai
    adapterConfig: text("adapter_config").notNull().default("{}"), // JSON
    systemInstructions: text("system_instructions"),
    budgetMonthlyCents: integer("budget_monthly_cents").notNull().default(0),
    spentMonthlyCents: integer("spent_monthly_cents").notNull().default(0),
    permissions: text("permissions").notNull().default("{}"), // JSON
    metadata: text("metadata"), // JSON
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => ({
    statusIdx: index("agents_status_idx").on(table.status),
    reportsToIdx: index("agents_reports_to_idx").on(table.reportsTo),
  })
);

// ==========================================
// Capabilities
// ==========================================
export const capabilities = sqliteTable(
  "capabilities",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull().unique(),
    description: text("description").notNull(),
    inputSchema: text("input_schema").notNull(), // JSON
    outputSchema: text("output_schema"), // JSON
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  }
);

// ==========================================
// Goals & Workflows
// ==========================================
export const goals = sqliteTable(
  "goals",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id"),
    description: text("description").notNull(),
    constraints: text("constraints").notNull().default("{}"), // JSON
    status: text("status").notNull().default("pending"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  }
);

export const orchestrationRuns = sqliteTable(
  "orchestration_runs",
  {
    id: text("id").primaryKey(),
    goalId: text("goal_id").notNull(),
    projectId: text("project_id"),
    status: text("status").notNull().default("pending"), // pending, running, retrying, succeeded, failed
    attempt: integer("attempt").notNull().default(0),
    lastError: text("last_error"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (table) => ({
    goalIdx: index("orchestration_runs_goal_idx").on(table.goalId),
    statusIdx: index("orchestration_runs_status_idx").on(table.status),
  })
);

export const workflows = sqliteTable(
  "workflows",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id"),
    goalId: text("goal_id").notNull(), // references goals.id
    status: text("status").notNull().default("active"),
    edges: text("edges").notNull().default("[]"), // JSON array of from/to relationships
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => ({
    goalIdx: index("workflows_goal_idx").on(table.goalId),
  })
);

// ==========================================
// Tasks (adapted from issues)
// ==========================================
export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id"),
    goalId: text("goal_id").notNull(),
    workflowId: text("workflow_id"),
    parentId: text("parent_id"), // for subtasks
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull().default("pending"), // pending, ready, in_progress, completed, failed, blocked
    assigneeAgentId: text("assignee_agent_id"),
    requiredCapabilities: text("required_capabilities").notNull().default("[]"), // JSON
    dependencies: text("dependencies").notNull().default("[]"), // JSON array of task IDs
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
    startedAt: integer("started_at", { mode: "timestamp" }),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (table) => ({
    goalIdx: index("tasks_goal_idx").on(table.goalId),
    statusIdx: index("tasks_status_idx").on(table.status),
    assigneeIdx: index("tasks_assignee_idx").on(table.assigneeAgentId),
    parentIdx: index("tasks_parent_idx").on(table.parentId),
  })
);

// ==========================================
// Executions (adapted from heartbeat runs)
// ==========================================
export const executions = sqliteTable(
  "executions",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id"),
    taskId: text("task_id").notNull(),
    agentId: text("agent_id").notNull(),
    status: text("status").notNull().default("running"), // running, completed, failed
    result: text("result"), // JSON execution result
    error: text("error"),
    startedAt: integer("started_at", { mode: "timestamp" }).notNull(),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (table) => ({
    taskIdx: index("executions_task_idx").on(table.taskId),
    agentIdx: index("executions_agent_idx").on(table.agentId),
    statusIdx: index("executions_status_idx").on(table.status),
  })
);

// ==========================================
// Contexts
// ==========================================
export const contexts = sqliteTable(
  "contexts",
  {
    id: text("id").primaryKey(),
    scope: text("scope").notNull(), // global, goal, workflow, task, agent, execution
    scopeId: text("scope_id").notNull(), // The ID of the specific scope entity
    payload: text("payload").notNull(), // JSON
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  },
  (table) => ({
    scopeIdx: index("contexts_scope_idx").on(table.scope, table.scopeId),
  })
);

// ==========================================
// Events
// ==========================================
export const events = sqliteTable(
  "events",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id"),
    type: text("type").notNull(),
    payload: text("payload").notNull(), // JSON
    status: text("status").notNull().default("pending"), // pending, processed, failed
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    processedAt: integer("processed_at", { mode: "timestamp" }),
  },
  (table) => ({
    statusIdx: index("events_status_idx").on(table.status),
  })
);

// ==========================================
// Artifacts
// ==========================================
export const artifacts = sqliteTable(
  "artifacts",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id").notNull(),
    agentId: text("agent_id").notNull(),
    type: text("type").notNull(), // e.g. markdown, code, json
    content: text("content").notNull(),
    uri: text("uri"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => ({
    taskIdx: index("artifacts_task_idx").on(table.taskId),
  })
);

// ==========================================
// Activity & Governance
// ==========================================
export const activityLogs = sqliteTable(
  "activity_logs",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id"),
    agentId: text("agent_id").notNull(),
    taskId: text("task_id"),
    action: text("action").notNull(),
    details: text("details").notNull(), // JSON
    costCents: integer("cost_cents").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => ({
    agentIdx: index("activity_logs_agent_idx").on(table.agentId),
    taskIdx: index("activity_logs_task_idx").on(table.taskId),
  })
);

// ==========================================
// Onboarding & Projects
// ==========================================
export const projects = sqliteTable(
  "projects",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  }
);

export const missions = sqliteTable(
  "missions",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").notNull(),
    description: text("description").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  }
);

// ==========================================
// Messages (Chat)
// ==========================================
export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id"),
    goalId: text("goal_id"),
    taskId: text("task_id"),
    agentId: text("agent_id").notNull(),
    sender: text("sender").notNull(),
    recipient: text("recipient").notNull(),
    role: text("role").notNull(), // 'user', 'assistant', 'system'
    content: text("content").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => ({
    agentIdx: index("messages_agent_idx").on(table.agentId),
    taskIdx: index("messages_task_idx").on(table.taskId),
    goalIdx: index("messages_goal_idx").on(table.goalId),
  })
);
