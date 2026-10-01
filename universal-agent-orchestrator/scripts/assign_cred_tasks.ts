import mongoose from 'mongoose';
import { randomUUID } from 'crypto';
import { AgentModel, TaskModel, EventModel } from '../storage/schema';

const projectId = '05cc5330-14ad-474e-8dfa-bdf74bd0bf72';
const goalId = 'e63ac94e-191f-4329-ae9e-72eb7f36db81';

const taskData = [
  // CTO & Tech Specialists
  { role: 'CTO', title: 'Architect Gamified Payments Engine', desc: 'CRED offers a platform that rewards users for paying their credit card bills on time, while providing additional benefits such as exclusive offers and financial management tools. The objective is to make credit card payments more rewarding and engaging while helping users manage their finances effectively.' },
  { role: 'Payments Engineering', title: 'Implement Real-time Rewards Algorithm', desc: 'Develop real-time points calculation and reward crediting algorithms triggered immediately upon successful credit card payment.' },
  { role: 'Cloud Engineering', title: 'Scale Transaction Databases', desc: 'Scale the cloud transaction databases and optimize queries to handle increased load during high-reward payment windows.' },
  { role: 'Mobile Engineering', title: 'Develop Interactive Reward UI', desc: 'Build the interactive mystery reward UI and seamless bill payment flow on the mobile application.' },

  // CPO & Product Specialists
  { role: 'CPO', title: 'Define Financial Management Strategy', desc: 'Define the product roadmap and strategy for the new user-centric financial management and spending analytics dashboard.' },
  { role: 'Product Management', title: 'Curate Exclusive Brand Partnerships', desc: 'Source and integrate new exclusive brand partnerships for the credit card rewards catalog.' },
  { role: 'Product Design', title: 'Design Spending Analytics Interfaces', desc: 'Design intuitive, engaging spending analytics and budget tracking interfaces to help users manage finances effectively.' },

  // CISO & Security Specialists
  { role: 'CISO', title: 'Ensure Banking Data Compliance', desc: 'Ensure the new financial management features comply with all banking data protection regulations and PCI-DSS standards.' },
  { role: 'Security Engineering', title: 'Penetration Testing on Rewards API', desc: 'Perform rigorous penetration testing and vulnerability assessments on the new payments gateway and rewards API.' },

  // CMO & Marketing Specialists
  { role: 'CMO', title: 'Launch Financial Tools Campaign', desc: 'Design the go-to-market strategy and campaign to announce the new financial management tools and enhanced rewards.' },
  { role: 'Marketing Strategy', title: 'A/B Test Payment Notifications', desc: 'Execute A/B testing on push notifications and email reminders to maximize on-time bill payment conversions.' },

  // COO & Operations Specialists
  { role: 'COO', title: 'Streamline Banking Settlements', desc: 'Streamline operational workflows with banking partners to ensure faster payment settlements and lower failure rates.' },
  { role: 'Operations & Partnerships', title: 'Integrate Real-time Statement APIs', desc: 'Build and maintain API integrations with new credit card issuers for real-time statement fetching and balance updates.' }
];

async function main() {
  await mongoose.connect('mongodb://localhost:27017/orchestrator');
  console.log('Connected to MongoDB');

  // Fetch all agents for this project
  const agents = await AgentModel.find({ projectId }).lean();

  const tasksToInsert = [];
  const eventsToInsert = [];
  const now = new Date();

  for (const td of taskData) {
    const agent = agents.find(a => a.role === td.role);
    if (!agent) {
      console.log(`Agent with role ${td.role} not found, skipping task.`);
      continue;
    }

    const taskId = randomUUID();
    tasksToInsert.push({
      id: taskId,
      projectId,
      goalId,
      assigneeAgentId: agent.id,
      title: td.title,
      description: td.desc,
      type: 'PROJECT_TASK',
      status: 'pending',
      dependencies: '[]',
      createdAt: now,
      updatedAt: now
    });

    eventsToInsert.push({
      id: randomUUID(),
      projectId,
      goalId,
      type: 'TASK_CREATED',
      payload: JSON.stringify({ taskId, title: td.title }),
      createdAt: now
    });

    eventsToInsert.push({
      id: randomUUID(),
      projectId,
      goalId,
      type: 'TASK_ASSIGNED',
      payload: JSON.stringify({ taskId, agentId: agent.id }),
      createdAt: new Date(now.getTime() + 100) // slight offset
    });
  }

  if (tasksToInsert.length > 0) {
    await TaskModel.insertMany(tasksToInsert);
    await EventModel.insertMany(eventsToInsert);
    console.log(`Successfully assigned ${tasksToInsert.length} tasks based on the new CRED objective!`);
  }

  process.exit(0);
}

main().catch(console.error);
