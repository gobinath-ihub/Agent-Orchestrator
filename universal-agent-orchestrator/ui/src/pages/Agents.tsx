import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { useOnboarding } from '../context/OnboardingContext';

export default function Agents() {
  const [agents, setAgents] = useState<any[]>([]);
  const { project } = useOnboarding();
  const [editingAgent, setEditingAgent] = useState<any | null>(null);
  const [activeTab, setActiveTab] = useState<'configuration' | 'instructions' | 'skills'>('configuration');
  const [editForm, setEditForm] = useState({ systemInstructions: '', adapterType: '', apiKey: '' });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isEditingCEO = editingAgent ? (editingAgent.isDefault || (editingAgent.name === 'CEO' && editingAgent.role === 'Chief Executive Officer')) : false;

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

  const handleDelete = async () => {
    if (!editingAgent) return;
    if (isEditingCEO) {
      alert("Cannot delete the default Master Orchestrator (CEO).");
      return;
    }

    const confirmMsg = editingAgent.type === 'CSUITE_AGENT'
      ? `Are you sure you want to delete ${editingAgent.name} (${editingAgent.role})? This will also remove subordinate specialist agents and associated tasks.`
      : `Are you sure you want to delete ${editingAgent.name} (${editingAgent.role})?`;

    if (!window.confirm(confirmMsg)) return;

    setDeleting(true);
    try {
      await apiClient.deleteAgent(editingAgent.id);
      setEditingAgent(null);
      await load();
    } catch (err: any) {
      alert("Failed to delete agent: " + (err.response?.data?.error || err.message));
    } finally {
      setDeleting(false);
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
              const isCEO = agent.isDefault || (agent.name === 'CEO' && agent.role === 'Chief Executive Officer');
              return (
              <tr key={agent.id} className={`transition-colors ${isCEO ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/20'}`}>
                <td className="p-4 font-medium flex flex-col items-start gap-1">
                  <div className="flex items-center gap-2">
                    {agent.name}
                    {isCEO && <span className="text-[10px] uppercase tracking-wider bg-primary text-primary-foreground px-2 py-0.5 rounded-full">DEFAULT ORCHESTRATOR</span>}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Type: {isCEO ? 'System Agent' : (agent.type === 'DYNAMIC_AGENT' ? 'Dynamic Specialist' : 'C-Suite Executive')}
                  </span>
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
                    {(Array.isArray(agent.capabilities) ? agent.capabilities : JSON.parse(agent.capabilities || "[]")).map((cap: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-light-blue-surface text-brand-blue rounded text-xs">{cap}</span>
                    ))}
                  </div>
                </td>
                <td className="p-4">
                  <button onClick={() => handleEdit(agent)} className="px-3 py-1 bg-lavender-accent text-brand-blue rounded-md text-xs font-medium hover:opacity-90 transition-opacity">
                    Configure
                  </button>
                </td>
              </tr>
            )})}
            {agents.length === 0 && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted-foreground">No agents registered yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editingAgent && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-xl w-full max-w-5xl shadow-2xl flex flex-col h-[85vh] max-h-[800px]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-primary/10 text-primary rounded-lg flex items-center justify-center font-bold text-lg">
                  {editingAgent.name.charAt(0)}
                </div>
                <div>
                  <h2 className="text-xl font-bold leading-tight">{editingAgent.name}</h2>
                  <p className="text-xs text-muted-foreground">{editingAgent.role}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isEditingCEO && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting || saving}
                    className="px-3.5 py-2 bg-red-500/10 text-red-500 border border-red-500/30 hover:bg-red-500 hover:text-white rounded-lg font-medium text-sm transition-colors disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Delete Agent'}
                  </button>
                )}
                <button type="button" onClick={() => setEditingAgent(null)} className="px-4 py-2 bg-muted text-muted-foreground rounded-lg hover:bg-muted/80 font-medium text-sm transition-colors">Close</button>
                <button type="button" onClick={handleSave} disabled={saving || deleting} className="px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:opacity-90 font-medium text-sm disabled:opacity-50 transition-opacity">
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-6 pt-4 border-b border-border flex gap-6 overflow-x-auto">
              {(['configuration', 'instructions', 'skills'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`pb-3 text-sm font-medium capitalize border-b-2 transition-colors whitespace-nowrap ${activeTab === tab ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Content Area */}
            <div className="p-6 overflow-y-auto flex-1 bg-background/50">
              {activeTab === 'configuration' && (
                <div className="max-w-2xl mx-auto space-y-8">
                  {/* Identity */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4 text-foreground">Identity</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">Name</label>
                        <input type="text" value={editingAgent.name} disabled className="w-full bg-muted/50 border border-border rounded-lg px-3 py-2 text-muted-foreground cursor-not-allowed text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">Title / Role</label>
                        <input type="text" value={editingAgent.role} disabled className="w-full bg-muted/50 border border-border rounded-lg px-3 py-2 text-muted-foreground cursor-not-allowed text-sm" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">Capabilities</label>
                        <textarea disabled className="w-full bg-muted/50 border border-border rounded-lg px-3 py-2 text-muted-foreground cursor-not-allowed text-sm h-24 resize-none" value={(Array.isArray(editingAgent.capabilities) ? editingAgent.capabilities : JSON.parse(editingAgent.capabilities || "[]")).join(', ')} />
                      </div>
                    </div>
                  </div>

                  <hr className="border-border" />

                  {/* Adapter */}
                  <div>
                    <h3 className="text-lg font-semibold mb-4 text-foreground">Adapter & Permissions</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">Adapter Type</label>
                        <select
                          value={editForm.adapterType}
                          onChange={e => setEditForm({ ...editForm, adapterType: e.target.value })}
                          className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm"
                        >
                          <option value="nvidia">NVIDIA Nemotron</option>
                          <option value="claude">Anthropic Claude</option>
                          <option value="openai">OpenAI</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">API Key</label>
                        <div className="relative">
                          <input
                            type={showApiKey ? "text" : "password"}
                            value={editForm.apiKey}
                            onChange={e => setEditForm({ ...editForm, apiKey: e.target.value })}
                            placeholder="Enter API Key"
                            className="w-full bg-background border border-border rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary pr-16 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowApiKey(!showApiKey)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-[10px] font-bold tracking-wider uppercase bg-muted/50 px-2 py-1 rounded"
                          >
                            {showApiKey ? "Hide" : "Show"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {!isEditingCEO && (
                    <>
                      <hr className="border-border" />
                      <div className="p-5 border border-red-500/30 bg-red-500/5 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-sm font-semibold text-red-500">Danger Zone</h4>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Permanently delete this agent and clean up their associated tasks and sub-agent hierarchy.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleDelete}
                            disabled={deleting || saving}
                            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium text-xs disabled:opacity-50 transition-colors shadow-sm"
                          >
                            {deleting ? 'Deleting Agent...' : 'Delete Agent'}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'instructions' && (
                <div className="h-full flex flex-col">
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold text-foreground">System Instructions</h3>
                    <p className="text-sm text-muted-foreground">These instructions define the agent's behavior, identity, and standard operating procedures. Use Markdown.</p>
                  </div>
                  <textarea
                    value={editForm.systemInstructions}
                    onChange={e => setEditForm({ ...editForm, systemInstructions: e.target.value })}
                    placeholder="You are the CEO. Your job is to lead the company..."
                    className="w-full flex-1 bg-background border border-border rounded-xl p-4 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm font-mono leading-relaxed resize-none shadow-inner"
                  />
                </div>
              )}

              {activeTab === 'skills' && (
                <div className="max-w-3xl mx-auto space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">Available Skills</h3>
                      <p className="text-sm text-muted-foreground">Enable specialized tools and workflows for this agent.</p>
                    </div>
                    <button className="px-3 py-1.5 bg-muted text-muted-foreground text-xs font-medium rounded-lg hover:bg-muted/80 transition-colors">Browse Skill Store</button>
                  </div>
                  
                  <div className="bg-card border border-border rounded-xl overflow-hidden divide-y divide-border">
                    {/* Mock Skill 1 */}
                    <div className="p-4 flex items-start justify-between hover:bg-muted/10 transition-colors">
                      <div className="flex gap-4">
                        <div className="h-8 w-8 bg-green-500/10 text-green-500 rounded flex items-center justify-center font-bold text-sm">W</div>
                        <div>
                          <h4 className="text-sm font-bold text-foreground">web-search</h4>
                          <p className="text-xs text-muted-foreground mt-0.5">Allow the agent to search the internet for real-time information.</p>
                          <div className="mt-2 text-[10px] uppercase font-bold tracking-wider text-muted-foreground bg-muted inline-block px-1.5 py-0.5 rounded">Core Skill</div>
                        </div>
                      </div>
                      <div className="w-10 h-5 bg-primary rounded-full relative cursor-pointer">
                        <div className="absolute right-1 top-1 bg-white w-3 h-3 rounded-full"></div>
                      </div>
                    </div>
                    
                    {/* Mock Skill 2 */}
                    <div className="p-4 flex items-start justify-between hover:bg-muted/10 transition-colors">
                      <div className="flex gap-4">
                        <div className="h-8 w-8 bg-blue-500/10 text-blue-500 rounded flex items-center justify-center font-bold text-sm">D</div>
                        <div>
                          <h4 className="text-sm font-bold text-foreground">document-analysis</h4>
                          <p className="text-xs text-muted-foreground mt-0.5">Parse and extract information from PDFs, CSVs, and long-form documents.</p>
                          <div className="mt-2 text-[10px] uppercase font-bold tracking-wider text-muted-foreground bg-muted inline-block px-1.5 py-0.5 rounded">Data Skill</div>
                        </div>
                      </div>
                      <div className="w-10 h-5 bg-muted border border-border rounded-full relative cursor-pointer">
                        <div className="absolute left-1 top-1 bg-muted-foreground w-3 h-3 rounded-full"></div>
                      </div>
                    </div>

                    {/* Mock Skill 3 */}
                    <div className="p-4 flex items-start justify-between hover:bg-muted/10 transition-colors">
                      <div className="flex gap-4">
                        <div className="h-8 w-8 bg-purple-500/10 text-purple-500 rounded flex items-center justify-center font-bold text-sm">G</div>
                        <div>
                          <h4 className="text-sm font-bold text-foreground">github-integration</h4>
                          <p className="text-xs text-muted-foreground mt-0.5">Manage repositories, review PRs, and commit code directly.</p>
                          <div className="mt-2 text-[10px] uppercase font-bold tracking-wider text-muted-foreground bg-muted inline-block px-1.5 py-0.5 rounded">DevOps Skill</div>
                        </div>
                      </div>
                      <div className="w-10 h-5 bg-muted border border-border rounded-full relative cursor-pointer">
                        <div className="absolute left-1 top-1 bg-muted-foreground w-3 h-3 rounded-full"></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
