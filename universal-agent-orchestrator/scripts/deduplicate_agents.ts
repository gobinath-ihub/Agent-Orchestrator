import mongoose from 'mongoose';
import { AgentModel, TaskModel, MessageModel, ExecutionModel, OrchestrationRunModel } from '../storage/schema';
import 'dotenv/config';

async function runDeduplication() {
  console.log("Connecting to MongoDB...");
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/orchestrator');

  const projects = await AgentModel.distinct('projectId');
  projects.push(null); // Also check global agents

  let totalRemovedAgents = 0;
  let totalRemovedTasks = 0;

  for (const projectId of projects) {
    console.log(`\n--- Processing Project: ${projectId || 'GLOBAL'} ---`);

    const allAgents = await AgentModel.find({ projectId }).lean();
    
    // Group agents by identityKey or fallback grouping (parentAgentId + role)
    const cSuiteMap = new Map();
    const subAgentMap = new Map();
    const ceo = allAgents.find((a: any) => a.isDefault);

    for (const agent of allAgents) {
      if (agent.isDefault) continue;

      if (agent.type === 'CSUITE_AGENT') {
        const normalizedRole = agent.role.toLowerCase().replace(/[^a-z0-9]/g, '-');
        const key = `proj:${projectId || 'global'}:parent:${agent.parentAgentId || (ceo ? ceo.id : 'ceo')}:role:${normalizedRole}`;
        if (!cSuiteMap.has(key)) cSuiteMap.set(key, []);
        cSuiteMap.get(key).push(agent);
      } else if (agent.type === 'DYNAMIC_AGENT') {
        const normalizedRole = agent.role.toLowerCase().replace(/[^a-z0-9]/g, '-');
        const key = `proj:${projectId || 'global'}:parent:${agent.parentAgentId}:role:${normalizedRole}`;
        if (!subAgentMap.has(key)) subAgentMap.set(key, []);
        subAgentMap.get(key).push(agent);
      }
    }

    // Process C-Suite duplicates
    for (const [key, agents] of cSuiteMap.entries()) {
      if (agents.length > 1) {
        console.log(`Found ${agents.length} duplicates for C-Suite: ${key}`);
        
        // Pick the first one as canonical
        agents.sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        const canonical = agents[0];
        const duplicates = agents.slice(1);

        for (const dup of duplicates) {
          console.log(`  Migrating dependencies from ${dup.id} to ${canonical.id}...`);
          
          // Reassign Sub-Agents
          await AgentModel.updateMany({ parentAgentId: dup.id }, { $set: { parentAgentId: canonical.id, reportsTo: canonical.id } });
          
          // Reassign Tasks
          await TaskModel.updateMany({ assigneeAgentId: dup.id }, { $set: { assigneeAgentId: canonical.id } });
          
          // Reassign Executions
          await ExecutionModel.updateMany({ agentId: dup.id }, { $set: { agentId: canonical.id } });
          
          // Reassign Messages
          await MessageModel.updateMany({ agentId: dup.id }, { $set: { agentId: canonical.id } });

          // Remove duplicate
          await AgentModel.deleteOne({ id: dup.id });
          totalRemovedAgents++;
          console.log(`  Removed duplicate agent: ${dup.id}`);
        }
      }
    }

    // Process Sub-Agent duplicates
    const allAgentsAfterCSuite = await AgentModel.find({ projectId }).lean();
    subAgentMap.clear();
    for (const agent of allAgentsAfterCSuite) {
      if (agent.type === 'DYNAMIC_AGENT') {
        const normalizedRole = agent.role.toLowerCase().replace(/[^a-z0-9]/g, '-');
        const key = `proj:${projectId || 'global'}:parent:${agent.parentAgentId}:role:${normalizedRole}`;
        if (!subAgentMap.has(key)) subAgentMap.set(key, []);
        subAgentMap.get(key).push(agent);
      }
    }

    for (const [key, agents] of subAgentMap.entries()) {
      if (agents.length > 1) {
        console.log(`Found ${agents.length} duplicates for Sub-Agent: ${key}`);
        
        agents.sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        const canonical = agents[0];
        const duplicates = agents.slice(1);

        for (const dup of duplicates) {
          console.log(`  Migrating dependencies from ${dup.id} to ${canonical.id}...`);
          
          await TaskModel.updateMany({ assigneeAgentId: dup.id }, { $set: { assigneeAgentId: canonical.id } });
          await ExecutionModel.updateMany({ agentId: dup.id }, { $set: { agentId: canonical.id } });
          await MessageModel.updateMany({ agentId: dup.id }, { $set: { agentId: canonical.id } });

          await AgentModel.deleteOne({ id: dup.id });
          totalRemovedAgents++;
          console.log(`  Removed duplicate agent: ${dup.id}`);
        }
      }
    }

    // Process Task duplicates
    const allTasks = await TaskModel.find({ projectId }).lean();
    const taskMap = new Map();
    for (const task of allTasks) {
      const normalizedTitle = task.title.toLowerCase().replace(/[^a-z0-9]/g, '-');
      const key = `proj:${projectId || 'global'}:agent:${task.assigneeAgentId}:type:${task.type}:title:${normalizedTitle}`;
      if (!taskMap.has(key)) taskMap.set(key, []);
      taskMap.get(key).push(task);
    }

    for (const [key, tasks] of taskMap.entries()) {
      if (tasks.length > 1) {
        console.log(`Found ${tasks.length} duplicates for Task: ${key}`);
        tasks.sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        const canonical = tasks[0];
        const duplicates = tasks.slice(1);

        for (const dup of duplicates) {
          console.log(`  Migrating dependencies from task ${dup.id} to ${canonical.id}...`);
          
          await ExecutionModel.updateMany({ taskId: dup.id }, { $set: { taskId: canonical.id } });
          await MessageModel.updateMany({ taskId: dup.id }, { $set: { taskId: canonical.id } });
          
          // Reassign child tasks (if any depend on this parentTaskId)
          await TaskModel.updateMany({ parentTaskId: dup.id }, { $set: { parentTaskId: canonical.id } });

          await TaskModel.deleteOne({ id: dup.id });
          totalRemovedTasks++;
          console.log(`  Removed duplicate task: ${dup.id}`);
        }
      }
    }
    
    // Add identityKeys to canonical agents and tasks
    const remainingAgents = await AgentModel.find({ projectId }).lean();
    for (const agent of remainingAgents) {
      if (agent.isDefault) continue;
      const normalizedRole = agent.role.toLowerCase().replace(/[^a-z0-9]/g, '-');
      const key = `proj:${projectId || 'global'}:parent:${agent.parentAgentId || (ceo ? ceo.id : 'ceo')}:role:${normalizedRole}`;
      await AgentModel.updateOne({ id: agent.id }, { $set: { identityKey: key } });
    }
    
    const remainingTasks = await TaskModel.find({ projectId }).lean();
    for (const task of remainingTasks) {
      const normalizedTitle = task.title.toLowerCase().replace(/[^a-z0-9]/g, '-');
      const key = `proj:${projectId || 'global'}:agent:${task.assigneeAgentId}:type:${task.type}:title:${normalizedTitle}`;
      await TaskModel.updateOne({ id: task.id }, { $set: { identityKey: key } });
    }
  }

  console.log(`\n=== Migration Complete ===`);
  console.log(`Total duplicate agents removed: ${totalRemovedAgents}`);
  console.log(`Total duplicate tasks removed: ${totalRemovedTasks}`);
  process.exit(0);
}

runDeduplication().catch(console.error);
