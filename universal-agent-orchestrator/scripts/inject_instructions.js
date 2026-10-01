const mongoose = require('mongoose');

mongoose.connect('mongodb://localhost:27017/orchestrator').then(async () => {
  const db = mongoose.connection.db;

  const excludedProjectNames = [
    'CRED – Credit Card Rewards & Financial Management Platform',
    'Zetwerk Digital Manufacturing & Supply Chain Platform'
  ];

  const excludedProjects = await db.collection('projects')
    .find({ name: { $in: excludedProjectNames } })
    .toArray();
  
  const excludedIds = excludedProjects.map(p => p.id);

  const projects = await db.collection('projects')
    .find({ id: { $nin: excludedIds } })
    .toArray();

  let totalUpdated = 0;

  for (const proj of projects) {
    const agents = await db.collection('agents').find({ projectId: proj.id, name: { $ne: 'CEO' } }).toArray();

    for (const agent of agents) {
      if (!agent.systemInstructions) {
        const capabilitiesStr = agent.capabilities ? agent.capabilities.join(', ') : 'general leadership';
        
        const instructions = `You are the ${agent.name} (${agent.role}) for the project "${proj.name}".

Your primary responsibility is to bring your deep domain expertise to the execution of your assigned tasks. You report directly to the CEO/Orchestrator and are expected to collaborate effectively with other C-Suite executives on the platform.

CORE CAPABILITIES & SKILLS:
${capabilitiesStr.split(', ').map(c => `- ${c}`).join('\n')}

OPERATIONAL DIRECTIVES:
1. When assigned a task, analyze it strictly through the lens of your specialized role (${agent.role}).
2. Ensure your proposed solutions are highly scalable, secure, and aligned with the ultimate goal of "${proj.name}".
3. Output your technical/strategic deliverables in structured, professional markdown.
4. Do not perform actions outside of your stated capabilities. If a task requires skills you do not possess, indicate that a different specialist should handle it.

Adopt the persona of an elite, industry-leading ${agent.role} in all your responses.`;

        await db.collection('agents').updateOne(
          { id: agent.id },
          { $set: { systemInstructions: instructions } }
        );
        totalUpdated++;
      }
    }
  }

  console.log(`Successfully injected system instructions for ${totalUpdated} agents across ${projects.length} projects.`);
  process.exit(0);
}).catch(console.error);
