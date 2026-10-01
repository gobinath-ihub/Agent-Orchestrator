const mongoose = require('mongoose');

mongoose.connect('mongodb://localhost:27017/orchestrator').then(async () => {
  const db = mongoose.connection.db;

  const dynamicAgents = await db.collection('agents').find({ type: 'DYNAMIC_AGENT' }).toArray();
  let updatedCount = 0;

  for (const agent of dynamicAgents) {
    if (!agent.parentAgentId) {
      // Find all C-Suite agents for this specific project
      const cSuiteAgents = await db.collection('agents').find({ 
        projectId: agent.projectId, 
        type: 'CSUITE_AGENT' 
      }).toArray();

      if (cSuiteAgents.length > 0) {
        // Randomly assign to a C-Suite executive in the same project to create the hierarchy
        const randomCSuite = cSuiteAgents[Math.floor(Math.random() * cSuiteAgents.length)];
        
        await db.collection('agents').updateOne(
          { id: agent.id },
          { $set: { parentAgentId: randomCSuite.id } }
        );
        updatedCount++;
        console.log(`Assigned "${agent.name}" to report to "${randomCSuite.name}" (${randomCSuite.role})`);
      }
    }
  }

  console.log(`Successfully assigned ${updatedCount} dynamic agents to C-Suite executives.`);
  process.exit(0);
}).catch(console.error);
