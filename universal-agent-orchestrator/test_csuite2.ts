import { connectDb } from "./storage/db";
import { TaskModel, AgentModel } from "./storage/schema";
import { cSuiteAgent } from "./core/orchestrator/csuite";

async function run() {
  await connectDb();
  
  const projectId = '6a638a50-9ce4-400c-b89b-087a58406d81';
  
  const tasks = await TaskModel.find({ projectId }).lean();
  console.log(`Found ${tasks.length} total tasks in DHL project.`);
  
  let triggered = 0;
  for (const task of tasks) {
    if (task.assigneeAgentId && (task.status === 'ready' || task.status === 'pending')) {
      const agent = await AgentModel.findOne({ id: task.assigneeAgentId }).lean();
      if (agent && agent.role && (agent.role.includes("Chief") || agent.role.startsWith("C"))) {
        console.log(`Triggering sub-agent planning for task: "${task.title}" assigned to ${agent.role}`);
        try {
          await cSuiteAgent.planTask(task.id, agent.id);
          triggered++;
        } catch (e: any) {
          console.error(`Error planning task ${task.id}:`, e.message);
        }
        
        // Let it run for all tasks
      }
    }
  }
  
  console.log(`Done. Triggered ${triggered} tasks.`);
  process.exit(0);
}

run().catch(console.error);
