const mongoose = require('mongoose');
const { AgentModel } = require('./storage/schema');
require('dotenv').config();

async function fix() {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/agent_orchestrator');
  const agents = await AgentModel.find({ type: "CSUITE_AGENT" }).lean();
  
  const seen = new Set();
  const toDelete = [];
  
  for (const a of agents) {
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
