import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';

export default function Agents() {
  const [agents, setAgents] = useState<any[]>([]);
  const { project } = useOnboarding();
  const [editingAgent, setEditingAgent] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ systemInstructions: '', adapterType: '', apiKey: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (project?.id) {
      setAgents(await apiClient.getAgents(project.id));
    }
  };

  useEffect(() => {
    load();
    const int = setInterval(load, 3000);
    return () => clearInterval(int);
  }, [project?.id]);

  const [showApiKey, setShowApiKey] = useState(false);

  const handleEdit = (agent: any) => {
    setEditingAgent(agent);
    let apiKey = '';
    try {
      if (agent.adapterConfig) {
        const config = typeof agent.adapterConfig === 'string' ? JSON.parse(agent.adapterConfig) : agent.adapterConfig;
        apiKey = config.apiKey || '';
      }
    } catch (e) { }

    setEditForm({
      systemInstructions: agent.systemInstructions || '',
      adapterType: agent.adapterType || 'nvidia',
      apiKey
    });
    setShowApiKey(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAgent) return;
    setSaving(true);
    try {
      await apiClient.updateAgent(editingAgent.id, {
        systemInstructions: editForm.systemInstructions,
        adapterType: editForm.adapterType,
        adapterConfig: { apiKey: editForm.apiKey }
      });
      setEditingAgent(null);
      await load();
    } catch (err: any) {
      alert("Failed to update agent: " + err.message);
    } finally {
      setSaving(false);
    }
  };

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
              <th className="p-4 font-medium text-muted-foreground">Actions</th>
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
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${agent.status === 'working' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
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
                  <td className="p-4">
                    <button onClick={() => handleEdit(agent)} className="px-3 py-1 bg-secondary text-secondary-foreground rounded-md text-xs font-medium hover:opacity-90 transition-opacity">
                      Configure
                    </button>
                  </td>
                </tr>
              )
            })}
            {agents.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted-foreground">No agents registered yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editingAgent && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-card border border-border p-6 rounded-xl w-full max-w-2xl shadow-lg">
            <h2 className="text-xl font-bold mb-4">Configure Agent: {editingAgent.name}</h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">API Key</label>
                <div className="relative">
                  <input
                    type={showApiKey ? "text" : "password"}
                    value={editForm.apiKey}
                    onChange={e => setEditForm({ ...editForm, apiKey: e.target.value })}
                    placeholder="Enter API Key for this LLM provider "
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary pr-10"
                  />
                  <button 
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-xs font-medium"
                  >
                    {showApiKey ? "HIDE" : "SHOW"}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1">Adapter Type</label>
                <select
                  value={editForm.adapterType}
                  onChange={e => setEditForm({ ...editForm, adapterType: e.target.value })}
                  className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:border-primary"
                >
                  <option value="nvidia">NVIDIA (default)</option>
                  <option value="claude">Claude</option>
                </select>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button type="button" onClick={() => setEditingAgent(null)} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg hover:opacity-90 font-medium">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 font-medium disabled:opacity-50">
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
