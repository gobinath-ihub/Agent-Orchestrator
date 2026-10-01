import mongoose from 'mongoose';
import { TaskModel } from '../storage/schema';
import { csuiteOrchestrator } from '../core/orchestrator/csuite_orchestrator';
import 'dotenv/config';

async function main() {
  await mongoose.connect('mongodb://localhost:27017/orchestrator');
  
  const projectId = '015f8a55-90f5-45b8-855e-5da3bf7eb8de';
  const tasks = await TaskModel.find({ projectId, type: 'ORCHESTRATION_TASK', status: 'pending' }).lean();
  
  console.log(`Found ${tasks.length} pending ORCHESTRATION_TASKs. Starting execution...`);
  
  for (const t of tasks) {
    console.log(`\n--- Triggering for task ${t.title} ---`);
    await csuiteOrchestrator.planSubTasks(t.goalId, t.projectId, t.assigneeAgentId);
  }
  
  console.log('Finished orchestrations.');
  process.exit(0);
}

main().catch(console.error);
