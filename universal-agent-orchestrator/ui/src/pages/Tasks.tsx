import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';

export default function Tasks() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const { project } = useOnboarding();
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      if (project?.id) {
        setTasks(await apiClient.getTasks(project.id));
        setAgents(await apiClient.getAgents(project.id));
      }
    };
    load();
    const int = setInterval(load, 3000);
    return () => clearInterval(int);
  }, [project?.id]);

  const getAgent = (id: string) => {
    return agents.find(a => a.id === id);
  };

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Tasks</h1>
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="p-4 font-medium text-muted-foreground">Task</th>
              <th className="p-4 font-medium text-muted-foreground">Agent</th>
              <th className="p-4 font-medium text-muted-foreground">Status</th>
              <th className="p-4 font-medium text-muted-foreground">Dependencies</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {tasks.filter(task => task.assigneeAgentId && getAgent(task.assigneeAgentId) && task.status !== 'completed').map(task => (
              <tr key={task.id} onClick={() => navigate(`/tasks/${task.id}`)} className="hover:bg-muted/20 transition-colors cursor-pointer group">
                <td className="p-4 font-medium group-hover:text-primary transition-colors">{task.title}</td>
                <td className="p-4">
                  {(() => {
                    const agent = task.assigneeAgentId ? getAgent(task.assigneeAgentId) : null;
                    if (agent) {
                      return (
                        <Link to={`/workspace/${agent.id}`} className="inline-flex items-center hover:bg-muted/30 p-1.5 -ml-1.5 rounded-lg transition-colors group/agent" onClick={(e) => e.stopPropagation()}>
                          <div className="w-6 h-6 mr-3 rounded-full bg-lavender-accent flex items-center justify-center text-[10px] font-bold border border-lavender-accent text-brand-blue relative shrink-0">
                            {agent.name.substring(0,2)}
                            {agent.status === 'working' ? (
                              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-success animate-pulse border border-surface-white"></span>
                            ) : (
                              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-tertiary-text border border-surface-white"></span>
                            )}
                          </div>
                          <span className="font-medium text-muted-foreground group-hover/agent:text-primary transition-colors">{agent.name}</span>
                        </Link>
                      );
                    }
                    return <span className="text-muted-foreground">Unassigned</span>;
                  })()}
                </td>
                <td className="p-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                    task.status === 'completed' ? 'bg-success/10 text-success border-success/20' : 
                    task.status === 'failed' ? 'bg-danger/10 text-danger border-danger/20' :
                    task.status === 'running' ? 'bg-primary/10 text-primary border-primary/20' :
                    'bg-warning/10 text-warning border-warning/20'
                  }`}>
                    {task.status}
                  </span>
                </td>
                <td className="p-4 text-muted-foreground text-xs font-mono">
                  {JSON.parse(task.dependencies || "[]").length} dep(s)
                </td>
              </tr>
            ))}
            {tasks.filter(task => task.assigneeAgentId && getAgent(task.assigneeAgentId) && task.status !== 'completed').length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-muted-foreground">No assigned tasks yet. Start an orchestration to create tasks.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
