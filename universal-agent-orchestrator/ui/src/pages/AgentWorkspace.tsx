import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';
import { ChevronRight, Send } from 'lucide-react';

export default function AgentWorkspace() {
  const { agentId } = useParams();
  const { project } = useOnboarding();
  const [agent, setAgent] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [allAgents, allTasks, agentMessages, allMissions, allGoals] = await Promise.all([
        apiClient.getAgents(project?.id),
        apiClient.getTasks(project?.id),
        agentId ? apiClient.getMessages(agentId) : Promise.resolve([]),
        apiClient.getMissions(project?.id),
        apiClient.getGoals(project?.id)
      ]);
      
      const foundAgent = allAgents.find((a: any) => a.id === agentId);
      setAgent(foundAgent);

      if (foundAgent) {
        const agentTasks = allTasks.filter((t: any) => t.assignedAgent === foundAgent.name || t.assigneeAgentId === foundAgent.id);
        setTasks(agentTasks);
      }
      
      const oldestMission = allMissions.length > 0 ? [...allMissions].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0] : null;
      const oldestGoal = allGoals.length > 0 ? [...allGoals].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())[0] : null;
      
      (window as any)._workspaceContext = { mission: oldestMission?.description, goal: oldestGoal?.description };
      
      setMessages(agentMessages.map((m: any) => ({
        role: m.sender === 'USER' ? 'user' : 'agent',
        senderName: m.sender,
        content: m.content,
        time: new Date(m.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
      })));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (agentId) {
      loadData();
      const interval = setInterval(() => {
        if (agentId) {
          apiClient.getMessages(agentId).then(agentMessages => {
            setMessages(agentMessages.map((m: any) => ({
              role: m.sender === 'USER' ? 'user' : 'agent',
              senderName: m.sender,
              content: m.content,
              time: new Date(m.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
            })));
          });
        }
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [agentId, project?.id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const [isChatLoading, setIsChatLoading] = useState(false);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !agent || isChatLoading) return;

    const newMsg = { role: 'user', senderName: 'USER', content: chatInput, time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) };
    setMessages(prev => [...prev, newMsg]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const response = await fetch(`/api/agents/${agent.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: newMsg.content })
      });
      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to communicate with agent');
      }

      setMessages(prev => [...prev, {
        role: 'agent',
        senderName: agent.name,
        content: data.reply || "I am processing your request.",
        time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
      }]);
    } catch (err: any) {
      console.error(err);
      setMessages(prev => [...prev, { 
        role: 'agent', 
        senderName: 'System', 
        content: `Error: ${err.message}`, 
        time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
      }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  if (loading) return <div className="p-8 flex justify-center items-center h-full"><div className="animate-spin w-8 h-8 border-4 border-brand-blue border-t-transparent rounded-full"></div></div>;
  if (!agent) return <div className="p-8 text-center text-secondary-text">Agent not found.</div>;

  const completedTasks = tasks.filter(t => t.status === 'completed').length;
  const progressPercent = tasks.length > 0 ? (completedTasks / tasks.length) * 100 : 0;

  return (
    <div className="flex flex-col h-full bg-page-background text-primary-text p-6 md:p-10 pb-0 max-w-6xl mx-auto w-full font-sans relative">
      
      {/* Breadcrumbs */}
      <div className="flex items-center text-sm text-secondary-text mb-8 space-x-2">
        <Link to="/" className="hover:text-brand-blue transition-colors">Dashboard</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-dark-text font-medium">{agent.role}</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center space-x-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-lavender-accent flex items-center justify-center text-brand-blue font-bold border border-lavender-accent relative shadow-sm">
              {agent.name.substring(0, 3)}
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-success rounded-full border-2 border-surface-white"></span>
            </div>
            <h1 className="text-3xl font-bold text-dark-text tracking-tight">{agent.role}</h1>
          </div>
          <p className="text-secondary-text text-sm">{agent.name} &bull; {Array.isArray(agent.capabilities) ? agent.capabilities.join(", ") : (agent.capabilities || "General Tasks")}</p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto pr-2 pb-32 space-y-8 hide-scrollbar">
        
        {/* Context Details */}
        <div className="bg-surface-white border border-border-subtle rounded-2xl p-5 shadow-sm">
          <details className="group cursor-pointer">
            <summary className="font-bold text-sm text-dark-text uppercase tracking-wider mb-2 flex items-center outline-none">
              <span className="flex-1">Dynamic Agent Context</span>
              <span className="text-brand-blue group-open:rotate-180 transition-transform">▼</span>
            </summary>
            <div className="pt-4 space-y-4 text-sm border-t border-border-subtle mt-2">
              <div>
                <strong className="text-secondary-text">Project:</strong> 
                <p className="text-dark-text mt-1">{project?.name || 'N/A'}</p>
              </div>
              <div>
                <strong className="text-secondary-text">Project Mission:</strong> 
                <p className="text-dark-text mt-1">{(window as any)._workspaceContext?.mission || mission?.description || 'N/A'}</p>
              </div>
              <div>
                <strong className="text-secondary-text">Original User Problem / CEO Objective:</strong> 
                <p className="text-dark-text mt-1">{(window as any)._workspaceContext?.goal || plan?.analysis || 'N/A'}</p>
              </div>
              <div>
                <strong className="text-secondary-text">Agent System Instructions / Responsibility:</strong> 
                <p className="text-dark-text mt-1 whitespace-pre-wrap">{agent.systemInstructions || 'N/A'}</p>
              </div>
            </div>
          </details>
        </div>

        {/* Progress & Stats Bar */}
        <div className="bg-surface-white border border-border-subtle rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-secondary-text mb-3 uppercase tracking-wider">
            <div className="flex space-x-6">
              <span><strong className="text-dark-text">{completedTasks}/{tasks.length}</strong> done</span>
              <span><strong className="text-dark-text">{tasks.filter(t => t.status === 'running' || t.status === 'in_progress').length}</strong> in progress</span>
              <span><strong className="text-dark-text">4.4M</strong> tokens</span>
              <span><strong className="text-dark-text">10m 6s</strong> runtime</span>
            </div>
            {tasks.length > 0 && <span className="text-tertiary-text text-right truncate pl-4">Next up: {tasks.find(t => t.status !== 'completed')?.title || "Done"}</span>}
          </div>
          <div className="w-full bg-border-subtle h-2 rounded-full overflow-hidden">
            <div className="bg-success h-full rounded-full transition-all duration-1000" style={{ width: `${progressPercent}%` }}></div>
          </div>
        </div>

        {/* Assigned Tasks List */}
        {tasks.length > 0 && (
          <div className="bg-surface-white border border-border-subtle rounded-2xl p-5 shadow-sm mt-6">
            <h3 className="text-dark-text font-bold text-sm mb-4 uppercase tracking-wider">Assigned Tasks</h3>
            <div className="space-y-3">
              {tasks.map(task => (
                <div key={task.id} className="flex flex-col border border-border-subtle rounded-lg p-4 bg-page-background/50 hover:bg-page-background transition-colors">
                   <div className="flex justify-between items-start mb-2">
                     <span className="font-semibold text-dark-text text-sm">{task.title}</span>
                     <span className={`text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full font-bold ${
                       task.status === 'completed' ? 'bg-success/20 text-success' :
                       task.status === 'in_progress' || task.status === 'running' ? 'bg-brand-blue/20 text-brand-blue' :
                       'bg-gray-200 text-gray-600'
                     }`}>
                       {task.status || 'pending'}
                     </span>
                   </div>
                   {task.description && (
                     <p className="text-xs text-secondary-text leading-relaxed line-clamp-2">
                       {task.description}
                     </p>
                   )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Chat History & Objective */}
        <div className="space-y-6 pt-4">
          

            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-full lg:max-w-[80%] rounded-2xl p-5 ${msg.role === 'user' ? 'bg-brand-blue text-surface-white' : 'bg-surface-white border border-border-subtle text-dark-text shadow-sm'}`}>
                  {msg.role === 'agent' && (
                    <div className="flex items-center space-x-2 mb-3">
                       <div className="w-6 h-6 rounded-full bg-lavender-accent flex items-center justify-center text-brand-blue font-bold border border-lavender-accent text-[10px]">
                         {msg.senderName.substring(0, 3)}
                       </div>
                       <span className="font-bold text-xs uppercase tracking-wider text-secondary-text">{msg.senderName}</span>
                    </div>
                  )}
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                </div>
              </div>
            ))}
            
            {isChatLoading && (
              <div className="flex justify-start">
                <div className="max-w-full lg:max-w-[80%] rounded-2xl p-5 bg-surface-white border border-border-subtle text-dark-text shadow-sm flex items-center space-x-2">
                  <div className="w-6 h-6 rounded-full bg-lavender-accent flex items-center justify-center text-brand-blue font-bold border border-lavender-accent text-[10px]">
                    {agent.name.substring(0, 3)}
                  </div>
                  <span className="text-sm text-secondary-text animate-pulse">{agent.role} is thinking...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
      </div>

      {/* Sticky Chat Input */}
      <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-page-background via-page-background to-transparent pt-12 pb-6 px-6 md:px-10 pointer-events-none">
        <div className="max-w-6xl mx-auto pointer-events-auto">
          <form onSubmit={handleSendMessage} className="relative group">
            <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
              <span className="text-xs font-bold bg-light-blue-surface text-brand-blue px-2 py-1 rounded border border-lavender-accent">Agent mode</span>
            </div>
            <input 
              type="text" 
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={`Message ${agent.name} — describe what you want done...`}
              className="w-full bg-surface-white border border-border-subtle rounded-xl py-4 pl-32 pr-16 text-sm text-dark-text placeholder-tertiary-text focus:outline-none focus:border-brand-blue focus:ring-1 focus:ring-brand-blue shadow-lg transition-all"
            />
            <button 
              type="submit"
              disabled={!chatInput.trim()}
              className="absolute inset-y-2 right-2 px-4 flex items-center justify-center bg-brand-blue hover:bg-brand-blue/90 disabled:opacity-50 border border-transparent rounded-lg transition-colors"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
