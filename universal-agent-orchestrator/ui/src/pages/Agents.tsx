import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';

export default function Agents() {
  const [agents, setAgents] = useState<any[]>([]);
  const { project } = useOnboarding();

  useEffect(() => {
    const load = async () => {
      if (project?.id) {
        setAgents(await apiClient.getAgents(project.id));
      }
    };
    load();
    const int = setInterval(load, 3000);
    return () => clearInterval(int);
  }, [project?.id]);

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Agents</h1>
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 border-b border-border">
            <tr>
              <th className="p-4 font-medium text-muted-foreground">Agent Name</th>
              <th className="p-4 font-medium text-muted-foreground">Role</th>
              <th className="p-4 font-medium text-muted-foreground">Status</th>
              <th className="p-4 font-medium text-muted-foreground">Runtime</th>
              <th className="p-4 font-medium text-muted-foreground">Capabilities</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {agents.map(agent => {
              const isCEO = agent.isDefault || (agent.name === 'CEO' && agent.role === 'Chief Executive Orchestrator');
              return (
              <tr key={agent.id} className={`transition-colors ${isCEO ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/20'}`}>
                <td className="p-4 font-medium flex items-center">
                  {agent.name}
                  {isCEO && <span className="ml-2 text-[10px] uppercase tracking-wider bg-primary text-primary-foreground px-2 py-0.5 rounded-full">DEFAULT ORCHESTRATOR</span>}
                </td>
                <td className="p-4 text-muted-foreground">{agent.role}</td>
                <td className="p-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    agent.status === 'working' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                  }`}>
                    {agent.status}
                  </span>
                </td>
                <td className="p-4 text-muted-foreground">{agent.adapterType}</td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-2">
                    {JSON.parse(agent.capabilities || "[]").map((cap: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-muted rounded text-xs">{cap}</span>
                    ))}
                  </div>
                </td>
              </tr>
            )})}
            {agents.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted-foreground">No agents registered yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
