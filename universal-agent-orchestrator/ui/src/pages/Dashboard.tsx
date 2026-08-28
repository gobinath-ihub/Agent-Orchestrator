import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { ReactFlow, Controls, Background } from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useOnboarding } from '../context/OnboardingContext';
export default function Dashboard() {
  const [goals, setGoals] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [goalInput, setGoalInput] = useState('');
  const [isOrchestrating, setIsOrchestrating] = useState(false);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const { project, mission, goal } = useOnboarding();

  const loadData = async () => {
    try {
      const pId = project?.id;
      const [g, a, t, e] = await Promise.all([
        apiClient.getGoals(pId),
        apiClient.getAgents(pId),
        apiClient.getTasks(pId),
        apiClient.getEvents(pId)
      ]);
      setGoals(g);
      setAgents(a);
      setTasks(t);
      setEvents(e);
      
      const defaultCeo = a.find((agent: any) => agent.isDefault || (agent.name === 'CEO' && agent.role === 'Chief Executive Orchestrator'));
      
      const newNodes: Node[] = [];
      const newEdges: Edge[] = [];

      if (defaultCeo) {
        newNodes.push({ id: 'start', position: { x: 250, y: 0 }, data: { label: 'USER GOAL' }, type: 'input' });
        newNodes.push({ 
          id: 'ceo', 
          position: { x: 250, y: 100 }, 
          data: { label: `${defaultCeo.name}\n${defaultCeo.role}` }, 
          style: { backgroundColor: '#8b5cf6', color: 'white', fontWeight: 'bold', padding: '10px', borderRadius: '8px', textAlign: 'center' } 
        });
        newEdges.push({ id: 'e-start-ceo', source: 'start', target: 'ceo', animated: true });
      } else {
        // Fallback if no CEO is loaded yet but we want to show the generic graph root
        newNodes.push({ id: 'start', position: { x: 250, y: 0 }, data: { label: 'USER GOAL' }, type: 'input' });
        newNodes.push({ id: 'ceo', position: { x: 250, y: 100 }, data: { label: 'CEO / ORCHESTRATOR' }, style: { backgroundColor: '#8b5cf6', color: 'white', fontWeight: 'bold', padding: '10px', borderRadius: '8px', textAlign: 'center' } });
        newEdges.push({ id: 'e-start-ceo', source: 'start', target: 'ceo', animated: true });
      }

      // Build DAG for the latest workflow
      if (t.length > 0) {
        // Find tasks for the most recent goal
        const sortedGoals = [...g].sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        const recentGoalId = sortedGoals[sortedGoals.length - 1]?.id;
        const relevantTasks = t.filter((task: any) => task.goalId === recentGoalId);
        
        let xOffset = 100;
        
        // Find unique executives assigned to these tasks
        const uniqueExecutives = new Map<string, any>();
        relevantTasks.forEach((t: any) => {
          if (t.assigneeAgentId) {
            const exec = a.find((agent: any) => agent.id === t.assigneeAgentId);
            if (exec && !uniqueExecutives.has(exec.id)) {
              uniqueExecutives.set(exec.id, exec);
            }
          }
        });

        // Add executive nodes
        Array.from(uniqueExecutives.values()).forEach((exec: any) => {
          newNodes.push({
            id: exec.id,
            position: { x: xOffset, y: 250 },
            data: { label: `${exec.name}\n${exec.role}` },
            style: { backgroundColor: '#475569', color: 'white', padding: '10px', borderRadius: '8px', textAlign: 'center' }
          });
          newEdges.push({ id: `e-ceo-${exec.id}`, source: 'ceo', target: exec.id, animated: true });
          xOffset += 300;
        });

        // Add task nodes and connect to their respective executives
        let taskYOffset = 400;
        const executiveTaskXOffsets: Record<string, number> = {};
        
        Array.from(uniqueExecutives.values()).forEach((exec: any, index: number) => {
           executiveTaskXOffsets[exec.id] = 100 + (index * 300);
        });

        relevantTasks.forEach((task: any, index: number) => {
          let color = '#ccc';
          if (task.status === 'completed') color = '#22c55e';
          if (task.status === 'running' || task.status === 'in_progress') color = '#3b82f6';
          if (task.status === 'blocked' || task.status === 'pending') color = '#eab308';
          if (task.status === 'failed') color = '#ef4444';

          const exId = task.assigneeAgentId;
          const xPos = exId && executiveTaskXOffsets[exId] ? executiveTaskXOffsets[exId] : 250;

          newNodes.push({
            id: task.id,
            position: { x: xPos, y: taskYOffset },
            data: { label: `${task.title}\n${task.status.toUpperCase()}` },
            style: { border: `2px solid ${color}`, borderRadius: '8px', padding: '10px', textAlign: 'center', backgroundColor: '#1e293b', color: '#fff', width: 250 }
          });
          
          const deps = JSON.parse(task.dependencies || "[]");
          if (deps.length === 0) {
            // Root tasks connect to their executive
            if (exId) {
               newEdges.push({ id: `e-${exId}-${task.id}`, source: exId, target: task.id, animated: task.status === 'running' || task.status === 'pending' });
            } else {
               newEdges.push({ id: `e-ceo-${task.id}`, source: 'ceo', target: task.id, animated: task.status === 'running' || task.status === 'pending' });
            }
          } else {
            // Dependent tasks connect to their dependencies
            deps.forEach((dep: string) => {
              newEdges.push({ id: `e-${dep}-${task.id}`, source: dep, target: task.id, animated: task.status === 'running' || task.status === 'pending' });
            });
          }
          
          if (executiveTaskXOffsets[exId]) {
             taskYOffset += 120;
          } else {
             taskYOffset += 120;
          }
        });

        const allComplete = relevantTasks.length > 0 && relevantTasks.every((t: any) => t.status === 'completed');
        if (allComplete) {
           newNodes.push({
            id: 'end',
            position: { x: 400, y: taskYOffset + 50 },
            data: { label: 'COMPLETE' },
            type: 'output',
            style: { backgroundColor: '#22c55e', color: 'white', fontWeight: 'bold' }
          });
          
          // Connect leaves to end
          relevantTasks.forEach((task: any) => {
            const isDependencyForAnyone = relevantTasks.some((otherTask: any) => {
               const otherDeps = JSON.parse(otherTask.dependencies || "[]");
               return otherDeps.includes(task.id);
            });
            if (!isDependencyForAnyone) {
               newEdges.push({ id: `e-${task.id}-end`, source: task.id, target: 'end' });
            }
          });
        }
      }

      setNodes(newNodes);
      setEdges(newEdges);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 2000); // Polling every 2 seconds
    return () => clearInterval(interval);
  }, [project?.id]);

  const handleCreateGoal = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!goalInput || !project?.id) return;
    
    setIsOrchestrating(true);
    try {
      const plan = await apiClient.planGoal(goalInput, project.id, mission?.id);
      await apiClient.executePlan(plan);
      setGoalInput('');
      await loadData();
    } catch (err: any) {
      console.error(err);
      alert("Failed to orchestrate goal: " + err.message);
    } finally {
      setIsOrchestrating(false);
    }
  };

  return (
    <div className="p-8 space-y-8">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-muted-foreground font-medium mb-2">Active Goals</h3>
          <p className="text-4xl font-bold text-foreground">{goals.length}</p>
        </div>
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-muted-foreground font-medium mb-2">Active Agents</h3>
          <p className="text-4xl font-bold text-foreground">{agents.length}</p>
        </div>
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-muted-foreground font-medium mb-2">Running Tasks</h3>
          <p className="text-4xl font-bold text-foreground">{tasks.filter(t => t.status === 'running' || t.status === 'in_progress').length}</p>
        </div>
      </div>

      {/* Goal Orchestration Form */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
        <div className="mb-4">
          <p className="text-lg font-bold text-foreground mb-1">Orchestrate a New Goal</p>
          <p className="text-sm text-muted-foreground">Enter a goal below for the CEO Agent to analyze and orchestrate dynamically.</p>
        </div>
        <form onSubmit={handleCreateGoal} className="flex flex-col space-y-4">
          <textarea
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="e.g. Research the latest AI trends and generate a summary report."
            className="w-full bg-background border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-primary outline-none transition-all min-h-[80px]"
            disabled={isOrchestrating}
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!goalInput || isOrchestrating}
              className="bg-primary text-primary-foreground py-2 px-6 rounded-lg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity uppercase tracking-wider flex justify-center items-center"
            >
              {isOrchestrating ? (
                <>
                  <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2"></div>
                  CEO is analyzing...
                </>
              ) : 'Start Orchestration'}
            </button>
          </div>
        </form>
      </div>
      

      {/* Project Context Header */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-primary">{project?.name || 'Active Project'}</h2>
            <p className="text-muted-foreground mt-1">Mission: {mission?.description || 'N/A'}</p>
          </div>
          <div className="bg-muted/50 border border-border p-3 rounded-lg max-w-sm">
            <span className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Current Goal</span>
            <p className="font-medium mt-1">{goal || 'N/A'}</p>
          </div>
        </div>
      </div>

      {/* DAG & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-sm overflow-hidden h-[600px] flex flex-col">
           <div className="p-4 border-b border-border bg-muted/20">
             <h2 className="font-semibold text-lg">Current Workflow</h2>
           </div>
           <div className="flex-1">
             <ReactFlow nodes={nodes} edges={edges} fitView>
               <Background color="#334155" gap={16} />
               <Controls />
             </ReactFlow>
           </div>
        </div>

        <div className="bg-card border border-border rounded-xl shadow-sm flex flex-col h-[600px]">
          <div className="p-4 border-b border-border bg-muted/20">
             <h2 className="font-semibold text-lg">Recent Activity</h2>
          </div>
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
             {events.slice(-20).reverse().map((event, i) => {
               // Determine event category and color
               let colorClass = "bg-primary";
               if (event.type.startsWith("GOAL_")) colorClass = "bg-purple-500";
               else if (event.type.startsWith("CEO_") || event.type === "PLAN_CREATED" || event.type === "CAPABILITIES_IDENTIFIED" || event.type.includes("AGENT_CREATION") || event.type === "AGENT_MATCH_NOT_FOUND" || event.type.includes("DYNAMIC_AGENT")) colorClass = "bg-indigo-500";
               else if (event.type.startsWith("TASK_") || event.type.startsWith("AGENT_") || event.type === "TOOL_CALLED") colorClass = "bg-blue-500";
               else if (event.type.startsWith("WORKFLOW_") || event.type.includes("DEPENDENCY")) colorClass = "bg-green-500";

               return (
                 <div key={i} className="flex items-start">
                   <div className={`w-2 h-2 mt-2 rounded-full ${colorClass} mr-3 shrink-0`} />
                   <div>
                     <p className="text-sm font-medium">{event.type}</p>
                     <p className="text-xs text-muted-foreground mt-1 whitespace-pre-wrap">
                       {typeof event.payload === 'string' ? event.payload : JSON.stringify(event.payload, null, 2)}
                     </p>
                   </div>
                 </div>
               );
             })}
          </div>
        </div>
      </div>
    </div>
  );
}
