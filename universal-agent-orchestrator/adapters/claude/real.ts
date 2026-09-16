import { AgentAdapter, Capability, ExecutionContext, ExecutionResult, SystemEvent, UniversalAgentContract, Task } from "../contract";
import Anthropic from '@anthropic-ai/sdk';

export class RealClaudeAdapter implements AgentAdapter {
  private config: Record<string, any> = {};

  initialize(config: Record<string, any>): void {
    this.config = config;
  }

  invoke(contract: UniversalAgentContract): void {
    // Factory delegates to contract
  }
}

export class RealClaudeAgentRuntime implements UniversalAgentContract {
  private anthropic: Anthropic;
  
  constructor(private agentId: string, private systemInstructions: string) {
    this.anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });
  }

  async execute(task: Task, context: ExecutionContext, capabilities: Capability[]): Promise<ExecutionResult> {
    console.log(`[RealClaudeAdapter] Executing task ${task.id} for agent ${this.agentId}`);
    
    try {
      // Very basic implementation. Real one would handle capabilities as tools.
      const response = await this.anthropic.messages.create({
        model: 'claude-3-5-sonnet-20240620',
        max_tokens: 1024,
        system: this.systemInstructions,
        messages: [{
          role: 'user',
          content: `Task Title: ${task.title}\nTask Description: ${task.description}\n\nPlease execute this task.`
        }]
      });

      return {
        status: "success",
        output: response.content[0].type === 'text' ? response.content[0].text : JSON.stringify(response.content)
      };
    } catch (e: any) {
      return {
        status: "failure",
        output: null,
        error: e.message
      };
    }
  }

  getCapabilities(): Capability[] {
    return [];
  }

  async handleEvent(event: SystemEvent): Promise<void> {
    console.log(`[RealClaudeAdapter] Agent ${this.agentId} handling event:`, event.type);
  }

  getStatus(): "idle" | "busy" | "offline" {
    return "idle";
  }

  async healthCheck(): Promise<boolean> {
    return true;
  }

  async cancel(): Promise<void> {}
}
