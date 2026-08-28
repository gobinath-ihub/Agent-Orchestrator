// Framework Core Contracts

export type EventType = "TASK_CREATED" | "TASK_COMPLETED" | "TASK_FAILED" | "AGENT_WAKEUP" | "DEPENDENCY_MET" | "ESCALATION" | "TOOL_CALLED" | "WORKFLOW_COMPLETED";

export interface SystemEvent {
  id: string;
  type: EventType;
  payload: any;
  timestamp: Date;
}

export interface Goal {
  id: string;
  description: string;
  constraints: Record<string, any>;
  status: "pending" | "active" | "completed" | "failed";
}

export interface Capability {
  name: string;
  description: string;
  inputSchema: any; // JSON schema or Zod schema definition
  outputSchema?: any;
}

export interface Task {
  id: string;
  goalId: string;
  description: string;
  requiredCapabilities: string[];
  status: "pending" | "ready" | "in_progress" | "completed" | "failed" | "blocked";
  dependencies: string[]; // Task IDs that must be completed first
  assigneeId?: string;
}

export interface Subtask extends Task {
  parentId: string;
}

export interface Workflow {
  id: string;
  goalId: string;
  tasks: Task[];
  edges: { from: string; to: string }[];
  status: "active" | "completed" | "failed";
}

export interface ExecutionContext {
  global: Record<string, any>;
  goal: Goal;
  workflow?: Workflow;
  task: Task;
  agent: { id: string; role: string };
  history: any[];
}

export interface ExecutionResult {
  status: "success" | "failure" | "escalation";
  output: any;
  artifacts?: Artifact[];
  error?: string;
}

export interface Execution {
  id: string;
  taskId: string;
  agentId: string;
  startTime: Date;
  endTime?: Date;
  status: "running" | "completed" | "failed";
  result?: ExecutionResult;
}

export interface Artifact {
  id: string;
  type: string;
  content: string;
  uri?: string;
}

export interface Tool {
  name: string;
  execute: (input: any) => Promise<any>;
}

export interface UniversalAgentContract {
  execute(task: Task, context: ExecutionContext, capabilities: Capability[]): Promise<ExecutionResult>;
  getCapabilities(): Capability[];
  handleEvent(event: SystemEvent): Promise<void>;
  getStatus(): "idle" | "busy" | "offline";
  healthCheck(): Promise<boolean>;
  cancel(): Promise<void>;
}

export interface AgentAdapter {
  initialize(config: Record<string, any>): void;
  invoke(contract: UniversalAgentContract): void;
}
