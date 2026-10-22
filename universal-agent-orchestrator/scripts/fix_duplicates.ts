import mongoose from 'mongoose';
import { AgentModel } from '../storage/schema';

async function fix() {
  await mongoose.connect('mongodb://localhost:27017/orchestrator');
  const agents = await AgentModel.find({ type: "CSUITE_AGENT" }).lean();
  
  const seen = new Set();
  const toDelete = [];
  
  for (const a of agents as any[]) {
    const key = `${a.projectId}-${a.role}`;
    if (seen.has(key)) {
      toDelete.push(a.id);
    } else {
      seen.add(key);
    }
  }
  
  if (toDelete.length > 0) {
    await AgentModel.deleteMany({ id: { $in: toDelete } });
    console.log(`Deleted ${toDelete.length} duplicate agents`);
  } else {
    console.log("No duplicates found");
  }
  process.exit(0);
}
fix();
