import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';
import { ChevronRight, Send } from 'lucide-react';

export default function TaskWorkspace() {
  const { taskId } = useParams();
  const { project } = useOnboarding();
  const [task, setTask] = useState<any>(null);
  const [agent, setAgent] = useState<any>(null);
  const [subTasks, setSubTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<any[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      
      const foundTask = await apiClient.getTask(taskId!);
      setTask(foundTask);

      if (foundTask) {
        const allAgents = await apiClient.getAgents(foundTask.projectId);
        const foundAgent = allAgents.find((a: any) => a.id === foundTask.assigneeAgentId || a.name === foundTask.assignedAgent);
        setAgent(foundAgent);
        
        if (foundAgent) {
          const taskMessages = await apiClient.getMessages(foundAgent.id, taskId);
          setMessages(taskMessages.map((m: any) => ({
            role: m.sender === 'USER' ? 'user' : 'agent',
            senderName: m.sender,
            content: m.content,
            time: new Date(m.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
          })));
        }
        
        // Mock sub-tasks for UI fidelity
        setSubTasks([
          { id: '1', title: `Execute Implementation for ${foundTask.title.substring(0, 15)}...`, status: 'completed' },
          { id: '2', title: `Prepare Rollout Proposal based on results`, status: 'in_progress' }
        ]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (taskId) {
      loadData();
      const interval = setInterval(() => {
        if (agent && taskId) {
          apiClient.getMessages(agent.id, taskId).then(taskMessages => {
            setMessages(taskMessages.map((m: any) => ({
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
  }, [taskId, project?.id, agent?.id]);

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
        body: JSON.stringify({ message: newMsg.content, taskId })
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
  if (!task) return <div className="p-8 text-center text-secondary-text">Task not found.</div>;

  const completedTasks = subTasks.filter(t => t.status === 'completed').length;
  const progressPercent = subTasks.length > 0 ? (completedTasks / subTasks.length) * 100 : 0;
  
  // Safe agent fallback if no agent assigned
  const safeAgent = agent || { name: 'Unassigned', role: 'System', capabilities: [] };

  return (
    <div className="flex flex-col h-full bg-page-background text-primary-text p-6 md:p-10 pb-0 max-w-6xl mx-auto w-full font-sans relative">
      
      {/* Breadcrumbs */}
      <div className="flex items-center text-sm text-secondary-text mb-8 space-x-2">
        <Link to="/tasks" className="hover:text-brand-blue transition-colors">Tasks</Link>
        <ChevronRight className="w-4 h-4" />
        <span className="text-dark-text font-medium">{task.id.split('-')[0].toUpperCase()} {task.title}</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-dark-text tracking-tight mb-2">{task.title}</h1>
          <p className="text-secondary-text text-sm">
            Status: <span className="text-dark-text font-medium uppercase tracking-wider">{task.status}</span> &bull; Assigned to:{' '}
            {safeAgent.id ? (
              <Link to={`/workspace/${safeAgent.id}`} className="text-brand-blue hover:underline hover:text-brand-blue/80 transition-colors">
                {safeAgent.name}
              </Link>
            ) : (
              safeAgent.name
            )}
          </p>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto pr-2 pb-32 space-y-8 hide-scrollbar">
        
        {/* Progress & Stats Bar */}
        <div className="bg-surface-white border border-border-subtle rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-secondary-text mb-3 uppercase tracking-wider">
            <div className="flex space-x-6">
              <span><strong className="text-dark-text">{completedTasks}/{subTasks.length}</strong> done</span>
              <span><strong className="text-dark-text">{subTasks.filter(t => t.status === 'in_progress').length}</strong> in progress</span>
              <span><strong className="text-dark-text">0</strong> blocked</span>
              <span><strong className="text-dark-text">4.4M</strong> tokens</span>
              <span><strong className="text-dark-text">10m 6s</strong> runtime</span>
            </div>
            {subTasks.length > 0 && <span className="text-tertiary-text text-right truncate pl-4">Next up: {subTasks.find(t => t.status !== 'completed')?.title || "Done"}</span>}
          </div>
          <div className="w-full bg-border-subtle h-2 rounded-full overflow-hidden">
            <div className="bg-success h-full rounded-full transition-all duration-1000" style={{ width: `${progressPercent}%` }}></div>
          </div>
        </div>

        {/* Chat History & Objective */}
        <div className="space-y-6 pt-4">
          
          {/* Task Assignment Message (From CEO) */}
          <div className="flex justify-start">
            <div className="max-w-full lg:max-w-[80%] rounded-2xl p-5 bg-surface-white border border-border-subtle text-dark-text shadow-sm">
              <div className="flex items-center space-x-2 mb-3">
                <div className="w-6 h-6 rounded-full bg-lavender-accent flex items-center justify-center text-brand-blue font-bold border border-lavender-accent text-[10px]">
                  CEO
                </div>
                <span className="font-bold text-xs uppercase tracking-wider text-secondary-text">CEO (Task Assignment)</span>
              </div>
              <div className="text-sm leading-relaxed whitespace-pre-wrap">
                <p className="font-bold mb-2 text-brand-blue">Task: {task.title}</p>
                <p>{task.description || "Execute task instructions as planned."}</p>
              </div>
            </div>
          </div>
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

            {isChatLoading && agent && (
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
              placeholder={`Message ${safeAgent.name} — describe what you want done...`}
              className="w-full bg-surface-white border border-border-subtle rounded-xl py-4 pl-32 pr-16 text-sm text-dark-text placeholder-tertiary-text focus:outline-none focus:border-brand-blue focus:ring-1 focus:ring-brand-blue shadow-lg transition-all"
              disabled={!agent}
            />
            <button 
              type="submit"
              disabled={!chatInput.trim() || !agent}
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
