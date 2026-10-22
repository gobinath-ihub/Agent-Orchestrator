import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/orchestrator';

async function fixAdapters() {
  await mongoose.connect(MONGODB_URI);
  console.log('[Fix] Connected to DB.');

  const db = mongoose.connection.db!;
  const agentsCol = db.collection('agents');

  const result = await agentsCol.updateMany(
    { type: "CSUITE_AGENT", adapterType: "gemini" },
    { $set: { adapterType: "nvidia" } }
  );

  console.log(`[Fix] Updated ${result.modifiedCount} C-Suite agents to use nvidia.`);
  
  await mongoose.disconnect();
}

fixAdapters().catch(console.error);
