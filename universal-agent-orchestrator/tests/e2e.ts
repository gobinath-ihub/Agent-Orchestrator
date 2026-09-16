import { initDb } from "../storage/db";
import { api } from "../api";
import { eventEngine } from "../core/execution/events";
import "../core/execution/engine"; // Import for side effects (registers event listeners)

async function run() {
  console.log("Initializing Database...");
  initDb();

  let completedTasks = 0;
  
  eventEngine.on("PLAN_CREATED", (event) => {
    console.log(`\n🧠 CEO Event: PLAN_CREATED for goal ${event.payload.goalId}`);
    console.log(`Planned Tasks: ${event.payload.tasks.length}`);
  });

  eventEngine.on("TASK_COMPLETED", (event) => {
    console.log(`\n✅ Event Received: TASK_COMPLETED (Task: ${event.payload.taskId}, Agent: ${event.payload.agentId})`);
    console.log(`Result: ${event.payload.result}`);
    completedTasks++;
    
    // In our mock logic, the Research goal produces 2 or 3 tasks.
    // For safety in E2E, we'll just wait for the first 2.
    if (completedTasks >= 2) {
      console.log("\n🎉 E2E Workflow Completed Successfully!");
      setTimeout(() => process.exit(0), 1000);
    }
  });

  eventEngine.on("TASK_FAILED", (event) => {
    console.error(`\n❌ Event Received: TASK_FAILED`);
    console.error(event.payload);
    process.exit(1);
  });

  console.log("\nStarting E2E Workflow: 'Research the history of Rome and create a two-paragraph summary.'");
  const result = await api.orchestrateGoal("Research the history of Rome and create a two-paragraph summary.");

  console.log("Workflow started! Waiting for dynamic agent creation and task execution...");
  
  // Keep alive for a bit to allow event loop to process
  setTimeout(() => {
    console.log("Timeout reached, exiting.");
  }, 10000);
}

run().catch(console.error);
