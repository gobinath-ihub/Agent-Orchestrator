import React, { useEffect, useState } from 'react';
import { useOnboarding } from '../../context/OnboardingContext';
import { apiClient } from '../../services/api';

export default function CeoAnalysis({ onNext }: { onNext: () => void }) {
  const { project, mission, goal, setPlan } = useOnboarding();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Simulated visual progression
    const steps = [
      "Project context loaded",
      "User task loaded",
      "Identifying required capabilities",
      "Selecting agents",
      "Creating task plan",
      "Assigning tasks"
    ];

    let currentStep = 0;
    const interval = setInterval(() => {
      if (currentStep < steps.length - 1) {
        currentStep++;
        setStep(currentStep);
      }
    }, 1500);

    // Actual API Call
    const fetchPlan = async () => {
      try {
        if (!goal || !project || !mission) return;
        
        // 1. Health check
        const healthRes = await fetch('http://localhost:3000/api/health/llm');
        if (healthRes.ok) {
          const health = await healthRes.json();
          if (!health.configured) {
            setError("NVIDIA Provider: Not configured. Missing NVIDIA_API_KEY.");
            clearInterval(interval);
            return;
          }
        }

        // 2. Generate plan
        const generatedPlan = await apiClient.planGoal(goal, project.id, mission.id);
        setPlan(generatedPlan);
        
        // 3. Execute plan
        await apiClient.executePlan(generatedPlan);
        
        clearInterval(interval);
        setTimeout(onNext, 1000); // give it a sec before transitioning
      } catch (err: any) {
        console.error(err);
        setError(err.message || "Failed to analyze goal.");
        clearInterval(interval);
      }
    };

    fetchPlan();

    return () => clearInterval(interval);
  }, []);

  const stepsLabels = [
    "Project context loaded",
    "User task loaded",
    "Identifying required capabilities",
    "Selecting agents",
    "Creating task plan",
    "Assigning tasks"
  ];

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background">
      <div className="max-w-md w-full p-8 bg-card border border-border rounded-xl shadow-lg flex flex-col items-center text-center">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-6"></div>
        <h1 className="text-2xl font-bold text-foreground mb-4 uppercase tracking-widest text-primary">CEO ANALYZING</h1>
        <p className="text-muted-foreground mb-8">Analyzing user goal and preparing orchestration plan.</p>
        
        {error ? (
          <div className="w-full p-4 mb-4 bg-red-500/10 border border-red-500/50 rounded-lg text-red-500 text-left">
            <h3 className="font-bold mb-1">Configuration Error</h3>
            <p className="text-sm">{error}</p>
          </div>
        ) : (
          <div className="w-full space-y-3 text-left bg-muted/30 p-4 rounded-lg">
          {stepsLabels.map((label, idx) => (
            <div key={idx} className={`flex items-center space-x-3 transition-opacity duration-500 ${idx <= step ? 'opacity-100' : 'opacity-50'}`}>
              <div className="flex-shrink-0 w-4 h-4 flex items-center justify-center">
                {idx < step ? (
                  <span className="text-green-500 font-bold">✓</span>
                ) : idx === step ? (
                  <span className="text-primary font-bold animate-pulse">●</span>
                ) : (
                  <span className="text-muted-foreground">○</span>
                )}
              </div>
              <span className={`text-sm ${idx <= step ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>{label}</span>
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  );
}
