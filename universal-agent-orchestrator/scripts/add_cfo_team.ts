import mongoose from 'mongoose';
import { randomUUID } from 'crypto';
import { AgentModel, TaskModel, EventModel } from '../storage/schema';

const projectId = '05cc5330-14ad-474e-8dfa-bdf74bd0bf72';
const goalId = 'e63ac94e-191f-4329-ae9e-72eb7f36db81';

async function main() {
  await mongoose.connect('mongodb://localhost:27017/orchestrator');
  console.log('Connected to MongoDB');

  // Find CEO
  const ceo = await AgentModel.findOne({ projectId, isDefault: true }).lean() ||
    await AgentModel.findOne({ projectId, name: 'CEO' }).lean();

  if (!ceo) {
    console.error('CEO not found for this project.');
    process.exit(1);
  }

  const now = new Date();

  // Create CFO
  const cfoId = randomUUID();
  const cfoAgent = {
    id: cfoId,
    projectId,
    name: 'Chief Financial Officer',
    role: 'CFO',
    type: 'CSUITE_AGENT',
    isDefault: false,
    status: 'ready',
    reportsTo: ceo.id,
    systemInstructions: 'You are the CFO. Your primary responsibility is to oversee the financial health, treasury operations, and risk management of the platform.',
    capabilities: JSON.stringify(['financial_strategy', 'risk_management', 'treasury']),
    adapterType: 'nvidia',
    adapterConfig: '{}',
    budgetMonthlyCents: 0,
    spentMonthlyCents: 0,
    permissions: '{}',
    createdAt: now,
    updatedAt: now
  };

  await AgentModel.create(cfoAgent);
  console.log('Created CFO Agent:', cfoId);

  // Sub agents for CFO
  const subAgentsData = [
    {
      name: 'Treasury Operations Analyst',
      role: 'Treasury Operations',
      caps: ['liquidity_management', 'settlements'],
      taskTitle: 'Automate Banking Settlements',
      taskDesc: 'CRED offers a platform that rewards users for paying their credit card bills on time, while providing additional benefits such as exclusive offers and financial management tools. The objective is to make credit card payments more rewarding and engaging while helping users manage their finances effectively.'
    },
    {
      name: 'Financial Risk Manager',
      role: 'Risk Management',
      caps: ['fraud_detection', 'credit_risk'],
      taskTitle: 'Implement Real-time Fraud Detection',
      taskDesc: 'Implement AI-driven risk modeling to detect fraudulent payment anomalies in real-time.'
    },
    {
      name: 'Financial Auditor',
      role: 'Compliance & Audit',
      caps: ['regulatory_compliance', 'financial_reporting'],
      taskTitle: 'Execute Quarterly Financial Audit',
      taskDesc: 'Perform comprehensive audits on the rewards issuance ledger to ensure regulatory compliance.'
    }
  ];

  const tasksToInsert = [];
  const eventsToInsert = [];

  for (const sub of subAgentsData) {
    const subId = randomUUID();
    const subAgent = {
      id: subId,
      projectId,
      name: sub.name,
      role: sub.role,
      type: 'DYNAMIC_AGENT',
      isDefault: false,
      status: 'ready',
      reportsTo: cfoId, // Reports to the new CFO
      systemInstructions: `You are the ${sub.role}. Apply your expertise to ensure secure and efficient operations.`,
      capabilities: JSON.stringify(sub.caps),
      adapterType: 'nvidia',
      adapterConfig: '{}',
      budgetMonthlyCents: 0,
      spentMonthlyCents: 0,
      permissions: '{}',
      createdAt: now,
      updatedAt: now
    };

    await AgentModel.create(subAgent);
    console.log(`Created Sub-Agent: ${sub.name} (${subId})`);

    const taskId = randomUUID();
    tasksToInsert.push({
      id: taskId,
      projectId,
      goalId,
      assigneeAgentId: subId,
      title: sub.taskTitle,
      description: sub.taskDesc,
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
      payload: JSON.stringify({ taskId, title: sub.taskTitle }),
      createdAt: now
    });
    eventsToInsert.push({
      id: randomUUID(),
      projectId,
      goalId,
      type: 'TASK_ASSIGNED',
      payload: JSON.stringify({ taskId, agentId: subId }),
      createdAt: new Date(now.getTime() + 100)
    });
  }

  // Also create a task for the CFO
  const cfoTaskId = randomUUID();
  tasksToInsert.push({
    id: cfoTaskId,
    projectId,
    goalId,
    assigneeAgentId: cfoId,
    title: 'Design Corporate Financial Strategy',
    description: 'Design the corporate strategy for funding the new credit card rewards platform while maintaining profitability.',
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
    payload: JSON.stringify({ taskId: cfoTaskId, title: 'Design Corporate Financial Strategy' }),
    createdAt: now
  });
  eventsToInsert.push({
    id: randomUUID(),
    projectId,
    goalId,
    type: 'TASK_ASSIGNED',
    payload: JSON.stringify({ taskId: cfoTaskId, agentId: cfoId }),
    createdAt: new Date(now.getTime() + 100)
  });

  await TaskModel.insertMany(tasksToInsert);
  await EventModel.insertMany(eventsToInsert);

  console.log(`Successfully assigned tasks and events for the CFO team!`);

  process.exit(0);
}

main().catch(console.error);
