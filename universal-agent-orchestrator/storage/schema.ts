import mongoose, { Schema, Document } from 'mongoose';

// ==========================================
// Agent Registry
// ==========================================
const agentSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  name: { type: String, required: true },
  role: { type: String, required: true, default: "general" },
  type: { type: String, required: true, default: "worker" },
  isDefault: { type: Boolean, required: true, default: false },
  status: { type: String, required: true, default: "idle" },
  reportsTo: { type: String },
  capabilities: { type: String }, // JSON string array of capability IDs
  adapterType: { type: String, required: true },
  adapterConfig: { type: String, required: true, default: "{}" }, // JSON string
  systemInstructions: { type: String },
  orchestrationId: { type: String },
  parentAgentId: { type: String },
  responsibility: { type: String },
  budgetMonthlyCents: { type: Number, required: true, default: 0 },
  spentMonthlyCents: { type: Number, required: true, default: 0 },
  permissions: { type: String, required: true, default: "{}" }, // JSON string
  metadata: { type: String }, // JSON string
  identityKey: { type: String, sparse: true, unique: true },
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true }
});
agentSchema.index({ status: 1 });
agentSchema.index({ reportsTo: 1 });

export const AgentModel = mongoose.models.Agent || mongoose.model('Agent', agentSchema);

// ==========================================
// Capabilities
// ==========================================
const capabilitySchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true, unique: true },
  description: { type: String, required: true },
  inputSchema: { type: String, required: true }, // JSON
  outputSchema: { type: String }, // JSON
  createdAt: { type: Date, required: true }
});

export const CapabilityModel = mongoose.models.Capability || mongoose.model('Capability', capabilitySchema);

// ==========================================
// Goals & Workflows
// ==========================================
const goalSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  description: { type: String, required: true },
  constraints: { type: String, required: true, default: "{}" }, // JSON string
  status: { type: String, required: true, default: "pending" },
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true }
});

export const GoalModel = mongoose.models.Goal || mongoose.model('Goal', goalSchema);

const orchestrationRunSchema = new Schema({
  id: { type: String, required: true, unique: true },
  goalId: { type: String, required: true },
  projectId: { type: String },
  status: { type: String, required: true, default: "pending" },
  attempt: { type: Number, required: true, default: 0 },
  lastError: { type: String },
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true },
  completedAt: { type: Date }
});
orchestrationRunSchema.index({ goalId: 1 });
orchestrationRunSchema.index({ status: 1 });

export const OrchestrationRunModel = mongoose.models.OrchestrationRun || mongoose.model('OrchestrationRun', orchestrationRunSchema);

const workflowSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  goalId: { type: String, required: true },
  status: { type: String, required: true, default: "active" },
  edges: { type: String, required: true, default: "[]" }, // JSON string array
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true }
});
workflowSchema.index({ goalId: 1 });

export const WorkflowModel = mongoose.models.Workflow || mongoose.model('Workflow', workflowSchema);

// ==========================================
// Tasks
// ==========================================
const taskSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  goalId: { type: String, required: true },
  workflowId: { type: String },
  parentTaskId: { type: String },
  title: { type: String, required: true },
  description: { type: String },
  type: { type: String, required: true, default: "PROJECT_TASK" },
  status: { type: String, required: true, default: "pending" },
  assigneeAgentId: { type: String },
  orchestrationId: { type: String },
  requiredCapabilities: { type: String, required: true, default: "[]" }, // JSON string array
  dependencies: { type: String, required: true, default: "[]" }, // JSON string array
  identityKey: { type: String, sparse: true, unique: true },
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true },
  startedAt: { type: Date },
  completedAt: { type: Date }
});
taskSchema.index({ goalId: 1 });
taskSchema.index({ status: 1 });
taskSchema.index({ assigneeAgentId: 1 });
taskSchema.index({ parentTaskId: 1 });

export const TaskModel = mongoose.models.Task || mongoose.model('Task', taskSchema);

// ==========================================
// Executions
// ==========================================
const executionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  taskId: { type: String, required: true },
  agentId: { type: String, required: true },
  status: { type: String, required: true, default: "running" },
  result: { type: String }, // JSON string
  error: { type: String },
  startedAt: { type: Date, required: true },
  completedAt: { type: Date }
});
executionSchema.index({ taskId: 1 });
executionSchema.index({ agentId: 1 });
executionSchema.index({ status: 1 });

export const ExecutionModel = mongoose.models.Execution || mongoose.model('Execution', executionSchema);

// ==========================================
// Contexts
// ==========================================
const contextSchema = new Schema({
  id: { type: String, required: true, unique: true },
  scope: { type: String, required: true },
  scopeId: { type: String, required: true },
  payload: { type: String, required: true }, // JSON string
  updatedAt: { type: Date, required: true }
});
contextSchema.index({ scope: 1, scopeId: 1 });

export const ContextModel = mongoose.models.Context || mongoose.model('Context', contextSchema);

// ==========================================
// Events
// ==========================================
const eventSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  type: { type: String, required: true },
  payload: { type: String, required: true }, // JSON string
  status: { type: String, required: true, default: "pending" },
  createdAt: { type: Date, required: true },
  processedAt: { type: Date }
});
eventSchema.index({ status: 1 });

export const EventModel = mongoose.models.Event || mongoose.model('Event', eventSchema);

// ==========================================
// Artifacts
// ==========================================
const artifactSchema = new Schema({
  id: { type: String, required: true, unique: true },
  taskId: { type: String, required: true },
  agentId: { type: String, required: true },
  type: { type: String, required: true },
  content: { type: String, required: true },
  uri: { type: String },
  createdAt: { type: Date, required: true }
});
artifactSchema.index({ taskId: 1 });

export const ArtifactModel = mongoose.models.Artifact || mongoose.model('Artifact', artifactSchema);

// ==========================================
// Activity Logs
// ==========================================
const activityLogSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  agentId: { type: String, required: true },
  taskId: { type: String },
  action: { type: String, required: true },
  details: { type: String, required: true }, // JSON string
  costCents: { type: Number, required: true, default: 0 },
  createdAt: { type: Date, required: true }
});
activityLogSchema.index({ agentId: 1 });
activityLogSchema.index({ taskId: 1 });

export const ActivityLogModel = mongoose.models.ActivityLog || mongoose.model('ActivityLog', activityLogSchema);

// ==========================================
// Projects & Missions
// ==========================================
const projectSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  status: { type: String, required: true, default: "active" },
  totalPromptTokens: { type: Number, required: true, default: 0 },
  totalCompletionTokens: { type: Number, required: true, default: 0 },
  totalTokens: { type: Number, required: true, default: 0 },
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true }
});

export const ProjectModel = mongoose.models.Project || mongoose.model('Project', projectSchema);

const missionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String, required: true },
  description: { type: String, required: true },
  status: { type: String, required: true, default: "active" },
  createdAt: { type: Date, required: true },
  updatedAt: { type: Date, required: true }
});

export const MissionModel = mongoose.models.Mission || mongoose.model('Mission', missionSchema);

// ==========================================
// Messages
// ==========================================
const messageSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String },
  goalId: { type: String },
  taskId: { type: String },
  agentId: { type: String, required: true },
  sender: { type: String, required: true },
  recipient: { type: String, required: true },
  role: { type: String, required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, required: true }
});
messageSchema.index({ agentId: 1 });
messageSchema.index({ taskId: 1 });
messageSchema.index({ goalId: 1 });

export const MessageModel = mongoose.models.Message || mongoose.model('Message', messageSchema);

// ==========================================
// Token Usage Tracking (Real-time LLM tokens)
// ==========================================
const tokenUsageSchema = new Schema({
  id: { type: String, required: true, unique: true },
  projectId: { type: String, required: true, index: true },
  goalId: { type: String },
  taskId: { type: String },
  agentId: { type: String },
  provider: { type: String, required: true },
  model: { type: String, required: true },
  operation: { type: String, required: true },
  promptTokens: { type: Number, required: true, default: 0 },
  completionTokens: { type: Number, required: true, default: 0 },
  totalTokens: { type: Number, required: true, default: 0 },
  createdAt: { type: Date, required: true, default: Date.now }
});
tokenUsageSchema.index({ projectId: 1, createdAt: -1 });
tokenUsageSchema.index({ operation: 1 });
tokenUsageSchema.index({ model: 1 });

export const TokenUsageModel = mongoose.models.TokenUsage || mongoose.model('TokenUsage', tokenUsageSchema);
