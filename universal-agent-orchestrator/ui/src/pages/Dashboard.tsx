import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { ReactFlow, Controls, Background } from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import { useNavigate } from 'react-router-dom';
import '@xyflow/react/dist/style.css';
import { useOnboarding } from '../context/OnboardingContext';
import { ChevronDown, Search, User, Bot, Check } from 'lucide-react';

export default function Dashboard() {
  const [goals, setGoals] = useState<any[]>([]);
  const [missions, setMissions] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [goalInput, setGoalInput] = useState('');
  const [selectedAssignee, setSelectedAssignee] = useState('ceo');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isOrchestrating, setIsOrchestrating] = useState(false);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const { project, mission, goal } = useOnboarding();
  const navigate = useNavigate();

  const loadData = async () => {
    try {
      const pId = project?.id;
      const [g, a, t, e, m] = await Promise.all([
        apiClient.getGoals(pId),
        apiClient.getAgents(pId),
        apiClient.getTasks(pId),
        apiClient.getEvents(pId),
        apiClient.getMissions(pId)
      ]);
      setGoals(g);
      setMissions(m);
      setAgents(a);
      setTasks(t);
      setEvents(e);

      const defaultCeo = a.find((agent: any) => agent.isDefault || (agent.name === 'CEO' && agent.role === 'Chief Executive Officer'));

      const newNodes: Node[] = [];
      const newEdges: Edge[] = [];
      const provisionedAgents = new Map();

      if (defaultCeo) {
        const ceoLabel = (
          <div className="flex items-center gap-3 bg-surface-white border border-border-subtle p-3 rounded-2xl text-left shadow-sm w-64">
            <div className="w-10 h-10 rounded-full bg-lavender-accent flex items-center justify-center text-brand-blue font-bold border border-lavender-accent relative shrink-0">
              {defaultCeo.name.substring(0, 3)}
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-success rounded-full border-2 border-surface-white"></span>
            </div>
            <div className="overflow-hidden">
              <div className="text-dark-text font-bold text-sm truncate">{defaultCeo.name}</div>
              <div className="text-secondary-text text-xs truncate">{defaultCeo.role}</div>
            </div>
          </div>
        );

        newNodes.push({
          id: 'ceo',
          position: { x: 250 - 128, y: 0 }, // centering w-64 (256px)
          data: { label: ceoLabel },
          style: { padding: 0, border: 'none', background: 'transparent' }
        });
      } else {
        // Fallback if no CEO is loaded yet but we want to show the generic graph root
        newNodes.push({ id: 'ceo', position: { x: 250 - 100, y: 0 }, data: { label: 'CEO / ORCHESTRATOR' }, style: { backgroundColor: 'var(--color-brand-blue)', color: 'white', fontWeight: 'bold', padding: '10px', borderRadius: '12px', textAlign: 'center', width: 200 } });
      }

      // Build DAG for all agents in the project
      // Level 2: C-Suite (agents reporting directly to CEO, or fallback if no parent specified)
      let level2Agents = a.filter((agent: any) => 
        agent.id !== defaultCeo?.id && 
        (!agent.reportsTo || agent.reportsTo === defaultCeo?.id || agent.type === "CSUITE_AGENT" || agent.type === "orchestrator")
      );
      
      // Level 3: Dynamic Agents (agents reporting to a C-Suite executive)
      let level3Agents = a.filter((agent: any) => 
        agent.id !== defaultCeo?.id && 
        agent.reportsTo && 
        agent.reportsTo !== defaultCeo?.id &&
        level2Agents.some((l2: any) => l2.id === agent.reportsTo)
      );

      if (level2Agents.length > 0) {
        const spacingL3 = 260; // Spacing between specialists
        const subtreeMargin = 40; // Margin between different C-Suite subtrees
        
        // Calculate the required width for each C-Suite subtree
        const subtreeWidths = level2Agents.map((exec: any) => {
          const mySubAgents = level3Agents.filter((sub: any) => sub.reportsTo === exec.id);
          const numSpecialists = mySubAgents.length;
          // Subtree width is either the width of the specialists or a minimum of 300px for the exec alone
          return Math.max(300, numSpecialists * spacingL3 + subtreeMargin);
        });

        const totalL2Width = subtreeWidths.reduce((sum: number, width: number) => sum + width, 0);
        let currentX = 250 - (totalL2Width / 2);

        level2Agents.forEach((exec: any, index: number) => {
          const subtreeWidth = subtreeWidths[index];
          const execXOffset = currentX + (subtreeWidth / 2);

          const execLabel = (
            <div className="flex items-center gap-3 bg-surface-white border border-border-subtle p-3 rounded-2xl text-left shadow-sm w-64 hover:border-brand-blue transition-colors">
              <div className="w-10 h-10 rounded-full bg-lavender-accent flex items-center justify-center text-brand-blue font-bold border border-lavender-accent relative shrink-0">
                {exec.name.substring(0, 3)}
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-success rounded-full border-2 border-surface-white"></span>
              </div>
              <div className="overflow-hidden">
                <div className="text-dark-text font-bold text-sm truncate">{exec.name}</div>
                <div className="text-secondary-text text-xs truncate">{exec.role}</div>
              </div>
            </div>
          );

          newNodes.push({
            id: exec.id,
            position: { x: execXOffset - 128, y: 150 },
            data: { label: execLabel },
            style: { padding: 0, border: 'none', background: 'transparent' }
          });
          
          if (defaultCeo) {
            newEdges.push({
              id: `e-ceo-${exec.id}`,
              source: 'ceo',
              target: exec.id,
              animated: true,
              style: { stroke: '#a0aec0', strokeWidth: 1.5 }
            });
          }

          // Process Level 3 agents under this C-Suite executive
          const mySubAgents = level3Agents.filter((sub: any) => sub.reportsTo === exec.id);
          if (mySubAgents.length > 0) {
            const totalL3 = mySubAgents.length;
            const startXL3 = execXOffset - ((totalL3 - 1) * spacingL3) / 2;

            mySubAgents.forEach((sub: any, subIndex: number) => {
              const subXOffset = startXL3 + (subIndex * spacingL3);

              const subLabel = (
                <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-200 p-2.5 rounded-xl text-left shadow-sm w-56 hover:border-indigo-400 transition-colors">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold border border-indigo-200 relative shrink-0">
                    {sub.name.substring(0, 2)}
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-success rounded-full border-2 border-surface-white"></span>
                  </div>
                  <div className="overflow-hidden">
                    <div className="text-dark-text font-bold text-xs truncate">{sub.name}</div>
                    <div className="text-indigo-600 text-[10px] truncate">{sub.role}</div>
                  </div>
                </div>
              );

              newNodes.push({
                id: sub.id,
                position: { x: subXOffset - 112, y: 300 }, // w-56 is 224px, half is 112
                data: { label: subLabel },
                style: { padding: 0, border: 'none', background: 'transparent' }
              });
              
              newEdges.push({
                id: `e-${exec.id}-${sub.id}`,
                source: exec.id,
                target: sub.id,
                animated: true,
                style: { stroke: '#818cf8', strokeWidth: 1.5, strokeDasharray: '4 4' } // Dashed line for 3rd layer
              });
            });
          }
          
          currentX += subtreeWidth;
        });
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
      if (selectedAssignee === 'ceo') {
        const existingGoalId = goals.length > 0 ? [...goals].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0]?.id : goal?.id;
        const plan = await apiClient.planGoal(goalInput, project.id, mission?.id, existingGoalId);
        await apiClient.executePlan(plan);
      } else {
        const agent = agents.find(a => a.id === selectedAssignee);
        if (agent) {
          const targetGoalId = goals[0]?.id || goal?.id;
          if (!targetGoalId) {
            alert("No active goal found. Please run an orchestration first.");
            setIsOrchestrating(false);
            return;
          }

          await apiClient.createTask({
            title: `Task for ${agent.name}`,
            description: goalInput,
            projectId: project?.id,
            goalId: targetGoalId,
            assigneeAgentId: agent.id,
            assignedAgent: agent.name,
            requiredCapabilities: []
          });
        }
      }
      setGoalInput('');
      await loadData();
      setIsOrchestrating(false);
    } catch (err: any) {
      console.error(err);
      const errData = err.response?.data?.error;
      const backendMessage = errData?.message || errData || err.message || "Unknown error occurred";
      const errorCode = errData?.code;
      
      if (errorCode === "ORCHESTRATION_LOCKED" || backendMessage.includes("already in progress")) {
        // Just let the spinner keep going for the first request
        return;
      }
      
      alert("Failed to assign task: " + backendMessage);
      setIsOrchestrating(false);
    }
  };

  const onNodeClick = (_: React.MouseEvent, node: Node) => {
    // Only navigate if it's an executive node (not 'start' or 'ceo' if it's generic, though 'ceo' now has the real ID if available)
    // Wait, in loadData, 'ceo' is the hardcoded ID for the CEO node. 
    // We can get the real CEO ID from the agents list.
    const realAgent = agents.find(a => a.id === node.id || (node.id === 'ceo' && a.isDefault));
    if (realAgent) {
      navigate(`/workspace/${realAgent.id}`);
    }
  };

  return (
    <div className="p-8 space-y-8">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-muted-foreground font-medium mb-2">Active Agents</h3>
          <p className="text-4xl font-bold text-foreground">{agents.length}</p>
        </div>
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-muted-foreground font-medium mb-2">Running Tasks</h3>
          <p className="text-4xl font-bold text-foreground">{tasks.filter(t => t.status === 'running' || t.status === 'in_progress').length}</p>
        </div>
      </div>

      {/* Task Assignment Form */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
        <div className="mb-4">
          <p className="text-lg font-bold text-foreground mb-1">Assign Task</p>
          <p className="text-sm text-muted-foreground">Select an agent and describe the task to be assigned.</p>
        </div>
        <form onSubmit={handleCreateGoal} className="flex flex-col space-y-4">
          <textarea
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="e.g. Design the technical architecture, security model, and data infrastructure for the banking platform."
            className="w-full bg-background border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-primary outline-none transition-all min-h-[80px]"
            disabled={isOrchestrating}
          />
          <div className="flex justify-between items-center">
            <div className="relative">
              <div
                onClick={() => !isOrchestrating && setIsDropdownOpen(!isDropdownOpen)}
                className={`flex items-center gap-2 bg-background border border-border text-foreground rounded-lg px-4 py-2.5 font-medium cursor-pointer ${isOrchestrating ? 'opacity-50 cursor-not-allowed' : 'hover:border-primary/50'}`}
              >
                <span className="text-muted-foreground">For</span>
                <span className="bg-muted px-2 py-0.5 rounded text-sm font-semibold">
                  {selectedAssignee === 'ceo' ? 'CEO' : agents.find(a => a.id === selectedAssignee)?.name || 'Assignee'}
                </span>
                <ChevronDown className="w-4 h-4 text-muted-foreground ml-2" />
              </div>

              {isDropdownOpen && (
                <div className="absolute left-0 mt-2 w-64 bg-card border border-border rounded-lg shadow-xl z-50 overflow-hidden text-foreground">
                  <div className="p-2 border-b border-border bg-card">
                    <div className="flex items-center bg-muted rounded px-3 py-1.5 border border-border">
                      <Search className="w-4 h-4 text-muted-foreground mr-2" />
                      <input
                        type="text"
                        placeholder="Search assignees..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="bg-transparent border-none text-foreground text-sm focus:outline-none w-full"
                        onClick={e => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-60 overflow-y-auto py-1 bg-card">
                    {(!searchQuery || "no assignee (ceo orchestration)".includes(searchQuery.toLowerCase())) && (
                      <div
                        onClick={() => { setSelectedAssignee('ceo'); setIsDropdownOpen(false); setSearchQuery(''); }}
                        className="flex items-center justify-between px-4 py-2 hover:bg-muted cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-foreground">
                          <User className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm">No assignee (CEO Orchestration)</span>
                        </div>
                        {selectedAssignee === 'ceo' && <Check className="w-4 h-4 text-primary" />}
                      </div>
                    )}
                    {agents.filter(a => !a.isDefault && a.name !== 'CEO' && a.name !== 'User' && a.name.toLowerCase().includes(searchQuery.toLowerCase())).map(a => (
                      <div
                        key={a.id}
                        onClick={() => { setSelectedAssignee(a.id); setIsDropdownOpen(false); setSearchQuery(''); }}
                        className="flex items-center justify-between px-4 py-2 hover:bg-muted cursor-pointer"
                      >
                        <div className="flex items-center gap-2 text-foreground">
                          <Bot className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm">{a.name}</span>
                        </div>
                        {selectedAssignee === a.id && <Check className="w-4 h-4 text-primary" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={!goalInput || isOrchestrating}
              className="bg-primary text-primary-foreground py-2.5 px-6 rounded-lg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity flex justify-center items-center"
            >
              {isOrchestrating ? (
                <>
                  <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2"></div>
                  Assigning...
                </>
              ) : 'Assign Task'}
            </button>
          </div>
        </form>
      </div>


      {/* Project Context Header */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-sm flex flex-col gap-4">
        <h2 className="text-xl font-bold text-primary">{project?.name || 'Active Project'}</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Goal Section */}
          <div className="md:border-r border-border md:pr-6">
            <span className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Project Goal</span>
            <p className="font-medium mt-1 text-foreground">
              {missions.length > 0
                ? [...missions].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0].description
                : (mission?.description || (goals.length > 0
                  ? [...goals].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0].description
                  : (goal?.description || 'N/A')))}
            </p>
          </div>

          {/* Task Section */}
          <div>
            <span className="text-xs uppercase font-bold text-brand-blue tracking-wider">Current Task</span>
            <p className="font-medium mt-1 text-foreground">
              {tasks.length > 0
                ? [...tasks].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0].description || [...tasks].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0].title
                : 'No active tasks'}
            </p>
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
            <ReactFlow nodes={nodes} edges={edges} onNodeClick={onNodeClick} fitView>
              <Background color="#cbd5e1" gap={16} />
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
              else if (event.type === "ORCHESTRATION_FAILED" || event.type.includes("ERROR") || event.type.includes("FAILED")) colorClass = "bg-red-500";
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

      {/* Orchestration Loading Overlay */}
      {isOrchestrating && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-card p-8 rounded-xl shadow-2xl border border-border flex flex-col items-center text-center max-w-sm w-full mx-4">
            <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-6"></div>
            <h2 className="text-xl font-bold text-foreground mb-2">
              {selectedAssignee === 'ceo' ? 'CEO Orchestrating...' : 'Assigning Task...'}
            </h2>
            <p className="text-muted-foreground text-sm">
              {selectedAssignee === 'ceo'
                ? 'Analyzing request and dynamically generating C- Suite Agents. This may take a couple of minutes.'
                : 'Assigning the task and notifying the agent.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
