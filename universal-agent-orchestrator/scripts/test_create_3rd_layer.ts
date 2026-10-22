import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import { randomUUID } from 'crypto';
dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/orchestrator';

async function testCreate3rdLayer() {
  await mongoose.connect(MONGODB_URI);
  console.log('[Test] Connected to DB.');

  const db = mongoose.connection.db!;
  const agentsCol = db.collection('agents');

  // Find the CPO agent
  const cpoAgent = await agentsCol.findOne({ role: "CPO" });
  if (!cpoAgent) {
    console.error("Could not find CPO agent. Exiting.");
    await mongoose.disconnect();
    return;
  }
  
  console.log(`[Test] Found CPO agent with ID: ${cpoAgent.id}`);

  const projectId = cpoAgent.projectId;
  const orchestrationId = cpoAgent.orchestrationId;
  const now = new Date();

  // Create two 3rd layer agents
  const agent1 = {
    id: randomUUID(),
    projectId,
    name: "User Research Specialist",
    role: "User Research Specialist",
    type: "DYNAMIC_AGENT",
    isDefault: false,
    status: "ready",
    parentAgentId: cpoAgent.id,
    orchestrationId,
    capabilities: ["user_interviews", "usability_testing", "persona_creation"],
    adapterType: "nvidia",
    adapterConfig: "{}",
    systemInstructions: "You are a User Research Specialist reporting to the CPO.",
    budgetMonthlyCents: 0,
    spentMonthlyCents: 0,
    permissions: "{}",
    createdAt: now,
    updatedAt: now
  };

  const agent2 = {
    id: randomUUID(),
    projectId,
    name: "Product Design Lead",
    role: "Product Design Lead",
    type: "DYNAMIC_AGENT",
    isDefault: false,
    status: "ready",
    parentAgentId: cpoAgent.id,
    orchestrationId,
    capabilities: ["wireframing", "prototyping", "ui_ux_design"],
    adapterType: "nvidia",
    adapterConfig: "{}",
    systemInstructions: "You are a Product Design Lead reporting to the CPO.",
    budgetMonthlyCents: 0,
    spentMonthlyCents: 0,
    permissions: "{}",
    createdAt: now,
    updatedAt: now
  };

  await agentsCol.insertMany([agent1, agent2]);
  
  console.log(`[Test] Successfully created two 3rd layer agents under CPO.`);
  
  await mongoose.disconnect();
}

testCreate3rdLayer().catch(console.error);
