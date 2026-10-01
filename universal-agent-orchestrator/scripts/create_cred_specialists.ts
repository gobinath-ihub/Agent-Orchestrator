import mongoose from 'mongoose';
import { randomUUID } from 'crypto';
import { AgentModel, TaskModel } from '../storage/schema';

const projectId = '05cc5330-14ad-474e-8dfa-bdf74bd0bf72';
const goalId = 'e63ac94e-191f-4329-ae9e-72eb7f36db81';

const specialistsData = [
  {
    csuiteId: 'b8c626e2-f0c0-4fff-9b10-a67009026009', // CTO
    agents: [
      {
        name: 'Backend Payments Engineer',
        role: 'Payments Engineering',
        capabilities: ['Node.js', 'Payment Gateways', 'UPI/BBPS Integration'],
        tasks: [
          { title: 'Integrate BBPS & UPI payment gateways', description: 'Build secure integrations for credit card bill settlements via BBPS and UPI.' }
        ]
      },
      {
        name: 'Cloud Infrastructure Architect',
        role: 'Cloud Engineering',
        capabilities: ['AWS', 'Kubernetes', 'Scalability'],
        tasks: [
          { title: 'Design scalable AWS infrastructure', description: 'Design high-throughput reward transactions infrastructure.' }
        ]
      },
      {
        name: 'Mobile Tech Lead',
        role: 'Mobile Engineering',
        capabilities: ['React Native', 'Mobile UI/UX', 'Performance Optimization'],
        tasks: [
          { title: 'Architect the React Native mobile app', description: 'Build architecture for smooth, lag-free payment UX.' }
        ]
      }
    ]
  },
  {
    csuiteId: 'e71cc8f8-1bc7-4991-9381-a2e84b942dea', // CPO
    agents: [
      {
        name: 'Rewards Product Manager',
        role: 'Product Management',
        capabilities: ['Gamification', 'Loyalty Programs', 'User Psychology'],
        tasks: [
          { title: 'Define the gamification engine', description: 'Design reward milestones for timely payments.' }
        ]
      },
      {
        name: 'UX/UI Designer',
        role: 'Product Design',
        capabilities: ['Figma', 'Neumorphism', 'Interaction Design'],
        tasks: [
          { title: 'Design the neomorphic visual interface', description: 'Create high-end visual interface for the credit card payment flow.' }
        ]
      }
    ]
  },
  {
    csuiteId: '0011a214-50fb-4478-b7e3-9587e626c3ce', // CISO
    agents: [
      {
        name: 'Security & Compliance Engineer',
        role: 'Security Engineering',
        capabilities: ['PCI-DSS', 'Encryption', 'Vulnerability Assessment'],
        tasks: [
          { title: 'Ensure PCI-DSS compliance', description: 'Ensure compliance for all saved card and transaction data.' }
        ]
      }
    ]
  },
  {
    csuiteId: 'f83380bc-e055-4132-945b-aaa1084ef188', // CFO
    agents: [
      {
        name: 'Treasury Operations Analyst',
        role: 'Financial Operations',
        capabilities: ['Reconciliation', 'Cash Flow Analysis', 'Financial Modeling'],
        tasks: [
          { title: 'Design cash-flow reconciliation model', description: 'Reconcile user payments and bank settlements.' }
        ]
      }
    ]
  },
  {
    csuiteId: '96cffdbd-667e-4326-bdec-3686e3fb008c', // COO
    agents: [
      {
        name: 'Partner Integration Specialist',
        role: 'Operations & Partnerships',
        capabilities: ['API Integration', 'Vendor Management', 'B2B Partnerships'],
        tasks: [
          { title: 'Onboard exclusive brand partners', description: 'Onboard partners for reward catalog redemption.' }
        ]
      }
    ]
  },
  {
    csuiteId: '92ffefe8-9a60-4e75-9355-09f8043d046d', // CDO
    agents: [
      {
        name: 'Financial Data Scientist',
        role: 'Data Science',
        capabilities: ['Machine Learning', 'Credit Scoring', 'Predictive Modeling'],
        tasks: [
          { title: 'Develop credit scoring models', description: 'Predict churn and credit risk based on payment behaviors.' }
        ]
      }
    ]
  },
  {
    csuiteId: '4ba2d3a3-ecb9-4cb8-9b09-c5a15a427ed7', // CMO
    agents: [
      {
        name: 'Growth Marketing Manager',
        role: 'Marketing Strategy',
        capabilities: ['User Acquisition', 'Referral Loops', 'Growth Hacking'],
        tasks: [
          { title: 'Design user acquisition strategy', description: 'Design viral referral loop and acquisition strategy.' }
        ]
      }
    ]
  }
];

mongoose.connect('mongodb://localhost:27017/orchestrator').then(async () => {
  console.log('Connected to MongoDB');
  const now = new Date();

  for (const csuite of specialistsData) {
    // Find orchestration task for parentId if available
    const csuiteTasks = await TaskModel.find({ assigneeAgentId: csuite.csuiteId }).lean();
    const orchestrationTask = csuiteTasks.find((t: any) => t.type === 'ORCHESTRATION_TASK') || csuiteTasks[0];
    const parentId = orchestrationTask ? orchestrationTask.id : null;

    for (const spec of csuite.agents) {
      const agentId = randomUUID();
      await AgentModel.create({
        id: agentId,
        projectId,
        name: spec.name,
        role: spec.role,
        type: 'DYNAMIC_AGENT',
        status: 'ready',
        isDefault: false,
        reportsTo: csuite.csuiteId,
        adapterType: 'nvidia',
        capabilities: JSON.stringify(spec.capabilities),
        systemInstructions: `You are the ${spec.name}. Your role is ${spec.role}.`,
        createdAt: now,
        updatedAt: now
      });

      for (const t of spec.tasks) {
        await TaskModel.create({
          id: randomUUID(),
          projectId,
          goalId,
          title: t.title,
          description: t.description,
          type: 'PROJECT_TASK',
          status: 'pending',
          assigneeAgentId: agentId,
          parentId,
          dependencies: '[]',
          requiredCapabilities: '[]',
          createdAt: now,
          updatedAt: now
        });
      }
      console.log(`Created agent ${spec.name} with ${spec.tasks.length} tasks (Reports To: ${csuite.csuiteId})`);
    }
  }

  console.log('Finished inserting 3rd-layer agents and tasks');
  process.exit(0);
}).catch(console.error);
