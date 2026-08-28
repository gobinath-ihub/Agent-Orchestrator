import { CEOAgent, CEODecision } from "../agents/ceo-agent.js";
import { ExecutiveAgent } from "../agents/executive-agent.js";
import { EventEmitter } from "events";

export class ProblemBreakdownWorkflow extends EventEmitter {
  private readonly eventBus = { publish: (msg: any) => console.log("[EventBus]", msg) };
  private readonly MAX_ITERATIONS = 5;

  constructor() {
    super();
  }

  // Phase 1: CEO creates a plan based on project + mission
  async generatePlan(projectCtx: any, missionCtx: any, userGoal: string): Promise<CEODecision> {
    const ceo = new CEOAgent();
    this.emit("Task Created", { problemStatement: userGoal });
    this.emit("CEO Analyzing", { stage: "CEO Analyzing", message: `CEO is analyzing the mission and project...` });
    
    // Pass the context inside the user goal for the CEO
    const fullPrompt = `PROJECT CONTEXT:
Name: ${projectCtx.name}
Description: ${projectCtx.description}

MISSION:
${missionCtx.statement}

NEW USER GOAL:
${userGoal}

Create an orchestration plan to achieve the NEW USER GOAL within the context of the Project and Mission.`;
    
    const decision: CEODecision = await ceo.decide(fullPrompt, []);
    return decision;
  }

  // Phase 2: Execute the plan and loop until complete
  async executePlan(initialDecision: CEODecision, projectCtx: any, missionCtx: any, userGoal: string): Promise<any> {
    const eventBus = this.eventBus;
    
    const originalWarn = console.warn;
    console.warn = (...args) => {
      if (args[0] && typeof args[0] === 'string' && args[0].includes("Validation Warnings:")) {
        this.emit("validation_warning", { source: args[0], warnings: args[1] });
      }
      originalWarn.apply(console, args);
    };

    try {
      const ceo = new CEOAgent();
      const executionContext: any[] = [];
      let iteration = 0;
      let finalResponse = "";
      
      const fullPrompt = `PROJECT CONTEXT:
Name: ${projectCtx.name}
Description: ${projectCtx.description}

MISSION:
${missionCtx.statement}

NEW USER GOAL:
${userGoal}`;

      let currentDecision = initialDecision;

      while (iteration < this.MAX_ITERATIONS) {
        iteration++;
        
        eventBus.publish({ topic: "orchestration.ceo.started", payload: { problemStatement: userGoal, iteration } });
        
        // Log CEO understanding for UI
        this.emit("progress", { stage: "CEO Decision", message: currentDecision.understanding });

        if (currentDecision.action === "COMPLETE") {
          this.emit("CEO Consolidating", { stage: "CEO Consolidating", message: "CEO is consolidating the final report." });
          finalResponse = currentDecision.finalConsolidatedResponse || "Goal completed successfully.";
          this.emit("Final Result", { finalResponse });
          break;
        }

        if (currentDecision.action === "CREATE_TASKS" && currentDecision.tasks && currentDecision.tasks.length > 0) {
          if (currentDecision.requiredAgents) {
             this.emit("Capabilities Identified", { stage: "Capabilities Identified", message: "Identifying required capabilities..." });
             this.emit("Executives Selected", { 
               stage: "Executives Selected", 
               message: `Selecting C-Suite members...`,
               data: currentDecision.requiredAgents
             });
          }

          this.emit("Tasks Created", { stage: "Tasks Created", message: `CEO created ${currentDecision.tasks.length} tasks.` });
          this.emit("Agents Executing", { stage: "Agents Executing", message: "C-Suite agents are executing tasks..." });

          // Execute tasks in parallel
          const taskPromises = currentDecision.tasks.map(async (task) => {
            const agent = new ExecutiveAgent(task.assignedRole);
            const result = await agent.executeTask(task, fullPrompt, executionContext);
            return {
              task: task.title,
              assignedRole: task.assignedRole,
              result
            };
          });

          const results = await Promise.all(taskPromises);
          
          this.emit("Results Returned", { stage: "Results Returned", message: "Executives have returned their results." });

          // Append to execution context
          executionContext.push({
            iteration,
            understanding: currentDecision.understanding,
            executedTasks: results
          });
          
          this.emit("assignments_created", { stage: "Assignments Completed", assignments: results });
        } else {
          break;
        }

        // Re-evaluate
        this.emit("CEO Analyzing", { stage: "CEO Analyzing", message: `CEO is evaluating results (Iteration ${iteration})...` });
        currentDecision = await ceo.decide(fullPrompt, executionContext);
      }

      if (iteration >= this.MAX_ITERATIONS && !finalResponse) {
        finalResponse = "Max iterations reached without a final consolidated response from the CEO.";
      }

      eventBus.publish({ topic: "orchestration.completed", payload: { finalResponse } });

      return finalResponse;
    } finally {
      console.warn = originalWarn;
    }
  }
}
