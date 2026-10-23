import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { ReactFlow, Controls, Background } from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import { useNavigate } from 'react-router-dom';
import '@xyflow/react/dist/style.css';
import { useOnboarding } from '../context/OnboardingContext';
import { ChevronDown, Search, User, Bot, Check, Zap, X, Cpu, ArrowUpRight, BarChart2, ShieldCheck, Clock, Layers } from 'lucide-react';
import { formatTokenScale } from '../services/tokens';

export default function Dashboard() {
  const [goals, setGoals] = useState<any[]>([]);
  const [missions, setMissions] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [tokenStats, setTokenStats] = useState<any>(null);
  const [systemStats, setSystemStats] = useState<any>(null);
  const [activeTokenScope, setActiveTokenScope] = useState<'project' | 'system'>('project');
  const [showTokenModal, setShowTokenModal] = useState(false);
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
      const [g, a, t, e, m, tok, sysTok] = await Promise.all([
        apiClient.getGoals(pId),
        apiClient.getAgents(pId),
        apiClient.getTasks(pId),
        apiClient.getEvents(pId),
        apiClient.getMissions(pId),
        pId ? apiClient.getProjectTokens(pId).catch(() => null) : Promise.resolve(null),
        apiClient.getSystemTokens().catch(() => null)
      ]);
      setGoals(g);
      setMissions(m);
      setAgents(a);
      setTasks(t);
      setEvents(e);
      if (tok) setTokenStats(tok);
      if (sysTok) setSystemStats(sysTok);

      const defaultCeo = a.find((agent: any) => agent.isDefault || (agent.name === 'CEO' && agent.role === 'Chief Executive Officer'));

      const newNodes: Node[] = [];
      const newEdges: Edge[] = [];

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
        const existingGoalId = goals.length > 0 ? [...goals].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0]?.id : (typeof goal === 'string' ? goal : (goal as any)?.id);
        const plan = await apiClient.planGoal(goalInput, project.id, mission?.id, existingGoalId);
        await apiClient.executePlan(plan);
      } else {
        const agent = agents.find(a => a.id === selectedAssignee);
        if (agent) {
          const targetGoalId = goals[0]?.id || (typeof goal === 'string' ? goal : (goal as any)?.id);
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
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-muted-foreground font-medium mb-2">Active Agents</h3>
          <p className="text-4xl font-bold text-foreground">{agents.length}</p>
        </div>
        <div className="bg-card border border-border p-6 rounded-xl shadow-sm">
          <h3 className="text-muted-foreground font-medium mb-2">Running Tasks</h3>
          <p className="text-4xl font-bold text-foreground">{tasks.filter(t => t.status === 'running' || t.status === 'in_progress').length}</p>
        </div>
        {(() => {
          const projScale = formatTokenScale(tokenStats?.totalTokens ?? 0);
          const promptScale = formatTokenScale(tokenStats?.totalPromptTokens ?? 0);
          const compScale = formatTokenScale(tokenStats?.totalCompletionTokens ?? 0);

          return (
            <div
              onClick={() => { setActiveTokenScope('project'); setShowTokenModal(true); }}
              className="bg-card border border-border hover:border-primary/50 transition-all p-6 rounded-xl shadow-sm cursor-pointer relative group flex flex-col justify-between"
              title="Click to view full real-time token breakdown and scale details"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                    <h3 className="text-muted-foreground font-medium">Project Tokens Consumed</h3>
                  </div>
                  <span className={`flex items-center gap-1.5 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${projScale.badgeClass}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    {projScale.scaleTier}
                  </span>
                </div>
                
                <div className="flex items-baseline gap-2">
                  <p className="text-4xl font-bold text-foreground font-mono">
                    {projScale.compact}
                  </p>
                  <span className="text-sm font-mono text-muted-foreground">
                    ({projScale.exact} tokens)
                  </span>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span>In: <strong className="text-foreground">{promptScale.compact}</strong></span>
                  <span>•</span>
                  <span>Out: <strong className="text-foreground">{compScale.compact}</strong></span>
                  <span>•</span>
                  <span className="text-emerald-500 font-semibold">{projScale.costEst}</span>
                </div>
                <span className="text-primary group-hover:underline text-[11px] font-semibold flex items-center gap-0.5">
                  Breakdown <ArrowUpRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          );
        })()}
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
                  : (typeof goal === 'string' ? goal : (goal as any)?.description || 'N/A')))}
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

      {/* Real-Time Project Token Breakdown Modal */}
      {showTokenModal && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-border bg-muted/20">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
                    <Zap className="w-5 h-5 fill-amber-500" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-foreground">Token Consumption Telemetry</h2>
                      <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-emerald-500 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        Real Time
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Live counters parsed directly from AI model completion headers • Strict Non-Mocked
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowTokenModal(false)}
                  className="text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-muted transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Scope Switcher Tabs */}
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-border/60">
                <button
                  onClick={() => setActiveTokenScope('project')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTokenScope === 'project'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <span>Active Project ({project?.name || 'Current'})</span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                    activeTokenScope === 'project' ? 'bg-primary-foreground/20 text-white' : 'bg-background text-foreground'
                  }`}>
                    {formatTokenScale(tokenStats?.totalTokens ?? 0).compact}
                  </span>
                </button>

                <button
                  onClick={() => setActiveTokenScope('system')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    activeTokenScope === 'system'
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Entire Platform (All Projects)</span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                    activeTokenScope === 'system' ? 'bg-primary-foreground/20 text-white' : 'bg-background text-foreground'
                  }`}>
                    {formatTokenScale(systemStats?.totalTokens ?? 0).compact}
                  </span>
                </button>
              </div>
            </div>

            {/* Modal Body */}
            {(() => {
              const currentData = activeTokenScope === 'project' ? tokenStats : systemStats;
              const totalTokens = currentData?.totalTokens ?? 0;
              const promptTokens = currentData?.totalPromptTokens ?? 0;
              const completionTokens = currentData?.totalCompletionTokens ?? 0;

              const totalScale = formatTokenScale(totalTokens);
              const promptScale = formatTokenScale(promptTokens);
              const compScale = formatTokenScale(completionTokens);

              const isMillion = totalTokens >= 1_000_000;
              const isThousand = totalTokens >= 1_000 && !isMillion;

              return (
                <div className="p-6 overflow-y-auto space-y-6 flex-1">
                  {/* Scale Level Indicator Banner */}
                  <div className={`p-4 rounded-xl border flex items-center justify-between ${
                    isMillion
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                      : isThousand
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                      : 'bg-blue-500/10 border-blue-500/30 text-blue-500'
                  }`}>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-background/80 flex items-center justify-center font-bold font-mono text-sm shadow-sm">
                        {isMillion ? 'M' : isThousand ? 'K' : '#'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm">
                            {isMillion ? 'Million Level Scale Active' : isThousand ? 'Thousands Level Scale Active (K-Scale)' : 'Units Level Scale Active'}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-background/60 font-semibold">
                            {totalScale.scaleTier}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {isMillion
                            ? `This ${activeTokenScope === 'project' ? 'project' : 'system'} is in the Millions (${totalScale.compact}). High-throughput execution tier.`
                            : isThousand
                            ? `Currently consuming at the Thousands level (${totalScale.compact}). Will scale to Millions (M-Scale) automatically at 1,000,000 tokens.`
                            : `Initial token tier (${totalScale.compact}). Displays exact count until 1,000 tokens are reached.`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      <span className="text-xs text-muted-foreground">Est. Cost</span>
                      <p className="font-bold text-foreground text-sm">{totalScale.costEst}</p>
                    </div>
                  </div>

                  {/* Primary Stat Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="bg-muted/30 border border-border p-4 rounded-xl">
                      <div className="flex items-center justify-between">
                        <span className="text-xs uppercase font-semibold text-muted-foreground">Total Consumed</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${totalScale.badgeClass}`}>
                          {totalScale.compact}
                        </span>
                      </div>
                      <p className="text-2xl font-bold font-mono text-foreground mt-2">
                        {totalScale.compact}
                      </p>
                      <div className="flex items-center justify-between mt-1 text-[11px] text-muted-foreground font-mono">
                        <span>Exact:</span>
                        <span className="font-semibold text-foreground">{totalScale.exact} tokens</span>
                      </div>
                    </div>

                    <div className="bg-muted/30 border border-border p-4 rounded-xl">
                      <div className="flex items-center justify-between">
                        <span className="text-xs uppercase font-semibold text-muted-foreground">Prompt (Input)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500 border border-blue-500/20">
                          {promptScale.compact}
                        </span>
                      </div>
                      <p className="text-2xl font-bold font-mono text-primary mt-2">
                        {promptScale.compact}
                      </p>
                      <div className="flex items-center justify-between mt-1 text-[11px] text-muted-foreground font-mono">
                        <span>Exact:</span>
                        <span className="font-semibold text-foreground">{promptScale.exact} tokens</span>
                      </div>
                    </div>

                    <div className="bg-muted/30 border border-border p-4 rounded-xl">
                      <div className="flex items-center justify-between">
                        <span className="text-xs uppercase font-semibold text-muted-foreground">Completion (Output)</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">
                          {compScale.compact}
                        </span>
                      </div>
                      <p className="text-2xl font-bold font-mono text-purple-400 mt-2">
                        {compScale.compact}
                      </p>
                      <div className="flex items-center justify-between mt-1 text-[11px] text-muted-foreground font-mono">
                        <span>Exact:</span>
                        <span className="font-semibold text-foreground">{compScale.exact} tokens</span>
                      </div>
                    </div>
                  </div>

                  {/* By Operation Breakdown with distinct categories */}
                  <div className="border border-border rounded-xl p-4 bg-muted/10">
                    <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                      <BarChart2 className="w-4 h-4 text-primary" />
                      Consumption by Operation ({activeTokenScope === 'project' ? 'Project Scope' : 'Platform Scope'})
                    </h3>
                    <div className="space-y-3">
                      {currentData?.byOperation && Object.keys(currentData.byOperation).length > 0 ? (
                        Object.entries(currentData.byOperation).map(([op, data]: [string, any]) => {
                          const opTotal = currentData.totalTokens || 1;
                          const percent = Math.min(100, Math.round(((data.totalTokens || 0) / opTotal) * 100));
                          
                          let label = op;
                          let barColor = "bg-primary";
                          let badgeTag = "Orchestration";

                          if (op === "CEO_GOAL_ANALYSIS") {
                            label = "CEO Workforce Orchestration";
                            barColor = "bg-blue-500";
                            badgeTag = "Executive";
                          } else if (op === "CSUITE_SUBTASK_PLANNING") {
                            label = "C-Suite Specialist Delegation";
                            barColor = "bg-purple-500";
                            badgeTag = "Delegation";
                          } else if (op === "AGENT_CHAT") {
                            label = "Agent Workspace Execution";
                            barColor = "bg-cyan-500";
                            badgeTag = "Execution";
                          } else if (op === "USER_PROMPT") {
                            label = "User Directives & Context Prompts";
                            barColor = "bg-amber-500";
                            badgeTag = "Input Feed";
                          } else if (op === "AGENT_COMPLETION") {
                            label = "Agent Executions & Model Responses";
                            barColor = "bg-emerald-500";
                            badgeTag = "Output Feed";
                          }

                          const opScale = formatTokenScale(data.totalTokens);

                          return (
                            <div key={op} className="space-y-1">
                              <div className="flex justify-between items-center text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-foreground">{label}</span>
                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-muted text-muted-foreground font-mono">
                                    {badgeTag} • {data.count} calls
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 font-mono">
                                  <span className="font-bold text-foreground">{opScale.compact}</span>
                                  <span className="text-muted-foreground text-[11px]">
                                    ({opScale.exact} • {percent}%)
                                  </span>
                                </div>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                                <div
                                  className={`${barColor} h-2 rounded-full transition-all duration-500`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-muted-foreground">No operations recorded yet.</p>
                      )}
                    </div>
                  </div>

                  {/* By Model Breakdown */}
                  <div className="border border-border rounded-xl p-4 bg-muted/10">
                    <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-purple-400" />
                      Consumption by AI Model
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {currentData?.byModel && Object.keys(currentData.byModel).length > 0 ? (
                        Object.entries(currentData.byModel).map(([mod, data]: [string, any]) => {
                          const modScale = formatTokenScale(data.totalTokens);
                          return (
                            <div key={mod} className="bg-card border border-border p-3 rounded-lg flex flex-col justify-between">
                              <span className="text-xs font-semibold text-foreground truncate" title={mod}>{mod}</span>
                              <div className="mt-2 flex items-center justify-between text-xs font-mono">
                                <span className="text-muted-foreground">{data.count} calls</span>
                                <div className="text-right">
                                  <span className="font-bold text-amber-500">{modScale.compact}</span>
                                  <span className="text-[10px] text-muted-foreground ml-1">({modScale.exact})</span>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-muted-foreground">No model activity recorded yet.</p>
                      )}
                    </div>
                  </div>

                  {/* Recent Real LLM Invocations */}
                  <div className="border border-border rounded-xl p-4 bg-muted/10">
                    <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-emerald-400" />
                      Recent Real LLM Invocations (Live Feed)
                    </h3>
                    <div className="max-h-56 overflow-y-auto space-y-2">
                      {currentData?.recent && currentData.recent.length > 0 ? (
                        currentData.recent.map((rec: any) => {
                          const recScale = formatTokenScale(rec.totalTokens);
                          return (
                            <div key={rec.id} className="bg-card border border-border p-2.5 rounded-lg flex items-center justify-between text-xs">
                              <div className="overflow-hidden mr-3">
                                <p className="font-medium text-foreground truncate">{rec.operation}</p>
                                <p className="text-[11px] text-muted-foreground truncate">{rec.model}</p>
                              </div>
                              <div className="text-right shrink-0 font-mono">
                                <p className="font-bold text-foreground">+{recScale.compact} <span className="text-[10px] text-muted-foreground font-normal">({recScale.exact})</span></p>
                                <p className="text-[10px] text-muted-foreground">
                                  {rec.promptTokens} in • {rec.completionTokens} out
                                </p>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-muted-foreground">No recent invocations.</p>
                      )}
                    </div>
                  </div>

                  {/* Consumption Guarantee Notice */}
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>Strict Non-Mocked Guarantee:</strong> All token metrics are captured in real-time directly from AI model API response usage headers (<code className="font-mono text-[11px]">usage.total_tokens</code>).
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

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
