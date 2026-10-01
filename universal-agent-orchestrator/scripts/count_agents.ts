import mongoose from 'mongoose';
import { AgentModel, TaskModel } from '../storage/schema';
import 'dotenv/config';

async function count() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/orchestrator');
  const allAgents = await AgentModel.find({}).lean();
  console.log(`Total agents in DB: ${allAgents.length}`);
  
  const csuites = allAgents.filter((a: any) => a.type === 'CSUITE_AGENT');
  const subagents = allAgents.filter((a: any) => a.type === 'DYNAMIC_AGENT');
  console.log(`C-Suite: ${csuites.length}`);
  console.log(`Sub-Agents: ${subagents.length}`);
  process.exit(0);
}

count().catch(console.error);
