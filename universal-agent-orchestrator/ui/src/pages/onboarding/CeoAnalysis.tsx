import { useEffect, useState } from 'react';
import { useOnboarding } from '../../context/OnboardingContext';
import { apiClient } from '../../services/api';

const STATUS_STAGES = [
  { status: 'pending', label: 'Creating Project' },
  { status: 'INITIALIZED', label: 'Initializing CEO' },
  { status: 'CEO_ANALYZING', label: 'CEO Analyzing Project & Selecting C-Suite Members' },
  { status: 'CSUITE_TASKS_CREATING', label: 'Creating C-Suite Agents & Tasks' },
  { status: 'SUBAGENT_ORCHESTRATION', label: 'Building C-Suite Teams & Generating Sub-Agents' },
  { status: 'VALIDATING_HIERARCHY', label: 'Validating Agent Hierarchy' },
  { status: 'ORCHESTRATION_COMPLETED', label: 'Orchestration Completed' }
];

export default function CeoAnalysis({ onNext }: { onNext: () => void }) {
  const { project, mission, goal } = useOnboarding();
  const [currentStatus, setCurrentStatus] = useState<string>('pending');
  const [error, setError] = useState<{ message: string, retryable: boolean } | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let interval: any;
    let runId: string | null = null;

    const startOrchestration = async () => {
      try {
        if (!goal || !project || !mission) return;

        // 1. Health check
        const healthRes = await fetch('http://localhost:3000/api/health/llm');
        if (healthRes.ok) {
          const health = await healthRes.json();
          if (!health.configured) {
            setError({ message: "NVIDIA Provider: Not configured. Missing NVIDIA_API_KEY.", retryable: false });
            return;
          }
        }

        // 2. Start orchestration background task
        const res = await apiClient.orchestrateGoal(goal, project.id, mission.id);
        runId = res.runId;
        setCurrentStatus(res.status);

        // 3. Poll for status
        interval = setInterval(async () => {
          if (!runId) return;
          try {
            const run = await apiClient.getOrchestrationRun(runId);
            setCurrentStatus(run.status);

            if (run.status === 'ORCHESTRATION_FAILED') {
              clearInterval(interval);
              setError({ message: run.lastError || "Sub-Agent generation failed", retryable: true });
            } else if (run.status === 'ORCHESTRATION_COMPLETED') {
              clearInterval(interval);
              setTimeout(() => {
                onNext();
              }, 1000);
            }
          } catch (pollErr) {
            console.error("Poll error", pollErr);
          }
        }, 2000);

      } catch (err: any) {
        console.error(err);
        const errData = err.response?.data?.error;
        const backendMessage = errData?.message || err.message || "Failed to analyze goal.";

        if (errData?.code === "ORCHESTRATION_LOCKED" || backendMessage.includes("already in progress")) {
          setTimeout(() => setRetryCount(prev => prev + 1), 5000);
          return;
        }

        const retryable = errData?.retryable ?? true;
        setError({ message: backendMessage, retryable });
      }
    };

    startOrchestration();

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [retryCount, goal, project, mission, onNext]);

  const [highestStageIndex, setHighestStageIndex] = useState<number>(0);

  useEffect(() => {
    const idx = STATUS_STAGES.findIndex(s => s.status === currentStatus);
    if (idx !== -1) {
      setHighestStageIndex(prev => Math.max(prev, idx));
    }
  }, [currentStatus]);

  const visualIndex = highestStageIndex;

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background">
      <div className="max-w-md w-full p-8 bg-card border border-border rounded-xl shadow-lg flex flex-col items-center text-center">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-6"></div>
        <h1 className="text-2xl font-bold text-foreground mb-4 uppercase tracking-widest text-primary">ORCHESTRATING AGENTS</h1>
        <p className="text-muted-foreground mb-8">Analyzing requirements and constructing agent hierarchy.</p>

        {error ? (
          <div className="w-full p-4 mb-4 bg-red-500/10 border border-red-500/50 rounded-lg text-red-500 text-left">
            <h3 className="font-bold mb-1">Orchestration Error</h3>
            <p className="text-sm">{error.message}</p>
            {error.retryable && (
              <button
                onClick={() => {
                  setError(null);
                  setCurrentStatus('pending');
                  setHighestStageIndex(0);
                  setRetryCount(prev => prev + 1);
                }}
                className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                Retry Orchestration
              </button>
            )}
          </div>
        ) : (
          <div className="w-full space-y-3 text-left bg-muted/30 p-4 rounded-lg">
            {STATUS_STAGES.map((stage, idx) => (
              <div key={idx} className={`flex items-center space-x-3 transition-opacity duration-500 ${idx <= visualIndex ? 'opacity-100' : 'opacity-50'}`}>
                <div className="flex-shrink-0 w-4 h-4 flex items-center justify-center">
                  {idx < visualIndex ? (
                    <span className="text-green-500 font-bold">✓</span>
                  ) : idx === visualIndex ? (
                    <span className="text-primary font-bold animate-pulse">●</span>
                  ) : (
                    <span className="text-muted-foreground">○</span>
                  )}
                </div>
                <span className={`text-sm ${idx <= visualIndex ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>{stage.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
