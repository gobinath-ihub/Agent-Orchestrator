import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';

export default function Tasks() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [agents, setAgents] = useState<any[]>([]);
  const { project } = useOnboarding();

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

  const getAgentName = (id: string) => {
    return agents.find(a => a.id === id)?.name || 'Unassigned';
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
            {tasks.map(task => (
              <tr key={task.id} className="hover:bg-muted/20 transition-colors">
                <td className="p-4 font-medium">{task.title}</td>
                <td className="p-4 text-muted-foreground">{getAgentName(task.assigneeAgentId)}</td>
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
            {tasks.length === 0 && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-muted-foreground">No tasks yet. Start an orchestration to create tasks.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
