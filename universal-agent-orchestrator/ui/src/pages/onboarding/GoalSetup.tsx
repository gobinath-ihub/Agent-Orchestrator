import React, { useState } from 'react';
import { useOnboarding } from '../../context/OnboardingContext';
import { apiClient } from '../../services/api';

export default function GoalSetup({ onNext }: { onNext: () => void }) {
  const { project, mission, setGoal, setPlan } = useOnboarding();
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !project || !mission) return;
    
    setLoading(true);
    setGoal(description);
    
    // We immediately trigger the plan creation here but we advance 
    // the UI so it shows the "CeoAnalysis" loader screen.
    // To do this, we don't await the plan here. We fire and forget,
    // and let the next screen poll or just await it itself.
    // Actually, it's easier to await it here, but while awaiting, we show the loading state.
    // The user wants a "CEO IS ANALYZING YOUR MISSION" screen.
    // So let's advance the state, and let the CeoAnalysis screen do the API call.
    onNext();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background">
      <div className="max-w-xl w-full p-8 bg-card border border-border rounded-xl shadow-lg">
        <h1 className="text-2xl font-bold text-foreground mb-2 text-center">What would you like the CEO to accomplish?</h1>
        <p className="text-muted-foreground mb-8 text-center">Describe the task or objective you want the CEO to orchestrate.</p>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <textarea
              name="agy_goal_field"
              autoComplete="off"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Analyze the requirements and create an execution plan by selecting the appropriate C-Suite executives and assigning them the necessary tasks."
              className="w-full bg-background border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-primary outline-none transition-all min-h-[120px]"
              autoFocus
            />
          </div>
          
          <button
            type="submit"
            disabled={!description || loading}
            className="w-full bg-primary text-primary-foreground py-3 rounded-lg font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            {loading ? 'Preparing...' : 'Give Task to CEO'}
          </button>
        </form>
      </div>
    </div>
  );
}
