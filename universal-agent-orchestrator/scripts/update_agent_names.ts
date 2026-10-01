import mongoose from 'mongoose';
import { AgentModel } from '../storage/schema';
import 'dotenv/config';

async function updateNames() {
  console.log("Connecting to MongoDB...");
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/orchestrator');

  console.log("Finding DYNAMIC_AGENTs with mismatched name and role...");
  
  // Find all sub agents
  const subAgents = await AgentModel.find({ type: 'DYNAMIC_AGENT' });
  
  let updatedCount = 0;
  
  for (const agent of subAgents) {
    if (agent.name !== agent.role) {
      console.log(`Updating Sub-Agent: changing name '${agent.name}' to '${agent.role}' (ID: ${agent.id})`);
      agent.name = agent.role;
      await agent.save();
      updatedCount++;
    }
  }

  console.log(`\nMigration complete. Updated ${updatedCount} Sub-Agents.`);
  process.exit(0);
}

updateNames().catch(console.error);
