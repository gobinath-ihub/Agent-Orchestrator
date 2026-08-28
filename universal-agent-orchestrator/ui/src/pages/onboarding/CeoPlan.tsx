import React, { useState } from 'react';
import { useOnboarding } from '../../context/OnboardingContext';
import { apiClient } from '../../services/api';
import { Users, Network, CheckCircle, Briefcase, UserPlus, Fingerprint } from 'lucide-react';

export default function CeoPlan({ onNext }: { onNext: () => void }) {
  const { plan } = useOnboarding();
  const [loading, setLoading] = useState(false);

  if (!plan) return null;

  const handleExecute = async () => {
    setLoading(true);
    try {
      await apiClient.executePlan(plan);
      onNext();
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
      <div className="max-w-4xl w-full bg-card border border-border rounded-xl shadow-lg flex flex-col h-[80vh]">
        <div className="p-6 border-b border-border text-center">
          <h1 className="text-2xl font-bold text-primary uppercase tracking-widest">CEO Orchestration Plan</h1>
          <p className="text-muted-foreground mt-2">Dynamic C-Suite selected and tasks broken down.</p>
        </div>
        
        <div className="flex-1 overflow-auto p-6 space-y-8">
          <section>
            <h2 className="text-lg font-semibold flex items-center mb-4"><CheckCircle className="w-5 h-5 mr-2 text-primary" /> Required Capabilities</h2>
            <div className="flex flex-wrap gap-2">
              {plan.requiredCapabilities.map(cap => (
                <div key={cap} className="bg-muted/50 border border-border px-3 py-1.5 rounded-full text-sm">
                  <span className="font-medium text-foreground capitalize">{cap.replace(/_/g, ' ')}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-lg font-semibold flex items-center mb-4"><UserPlus className="w-5 h-5 mr-2 text-primary" /> Selected C-Suite Executives</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {plan.agents?.map(agent => (
                <div key={agent.name} className="bg-muted/30 border border-border p-4 rounded-lg flex flex-col">
                  <span className="font-bold text-primary text-xl">{agent.name}</span>
                  <span className="text-sm font-medium text-foreground mt-1">{agent.role}</span>
                  <div className="text-xs text-muted-foreground mt-2">
                    {agent.reason}
                  </div>
                  
                  {/* Tasks for this executive */}
                  <div className="mt-4 pt-4 border-t border-border">
                    <h3 className="font-semibold text-sm mb-3">Assigned Tasks</h3>
                    <div className="space-y-3">
                      {plan.tasks.filter(t => t.assignedAgent === agent.name).map((task, idx) => (
                        <div key={task.id} className="bg-background border border-border p-3 rounded-md flex flex-col">
                          <div className="flex items-start justify-between">
                            <h4 className="font-bold text-foreground text-sm">{idx + 1}. {task.title}</h4>
                            <div className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded border border-primary/30 uppercase tracking-wide font-bold">
                              Pending
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">{task.description || "No description provided."}</p>
                          <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>Deps: {task.dependencies?.length || 0}</span>
                            <span className="capitalize">{task.requiredCapabilities?.[0]?.replace(/_/g, ' ') || "General"}</span>
                          </div>
                        </div>
                      ))}
                      {plan.tasks.filter(t => t.assignedAgent === agent.name).length === 0 && (
                        <p className="text-xs text-muted-foreground italic">No tasks assigned.</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="p-6 border-t border-border bg-muted/20 flex justify-end">
          <button
            onClick={handleExecute}
            disabled={loading}
            className="bg-primary text-primary-foreground px-8 py-3 rounded-lg font-bold hover:opacity-90 disabled:opacity-50 transition-opacity uppercase tracking-wider"
          >
            {loading ? 'Initiating...' : 'Start Orchestration'}
          </button>
        </div>
      </div>
    </div>
  );
}
