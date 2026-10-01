import React, { useState } from 'react';
import { useOnboarding } from '../../context/OnboardingContext';
import { apiClient } from '../../services/api';

export default function MissionSetup({ onNext }: { onNext: () => void }) {
  const { project, setMission } = useOnboarding();
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !project) return;
    setLoading(true);
    try {
      const mission = await apiClient.createMission(project.id, description);
      setMission(mission);
      onNext();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background">
      <div className="max-w-xl w-full p-8 bg-card border border-border rounded-xl shadow-lg">
        <h1 className="text-2xl font-bold text-foreground mb-2 text-center">Define your Goal</h1>
        <p className="text-muted-foreground mb-8 text-center">
          What is the overarching Goal for <strong className="text-foreground">{project?.name && project.name.length > 50 ? project.name.substring(0, 50) + '...' : project?.name}</strong>?
        </p>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <textarea
              name="agy_mission_field"
              autoComplete="off"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Build an AI-powered data analysis platform for healthcare providers"
              className="w-full bg-background border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-primary outline-none transition-all resize-none h-32"
              autoFocus
            />
          </div>
          
          <button
            type="submit"
            disabled={!description || loading}
            className="w-full bg-primary text-primary-foreground py-3 rounded-lg font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            {loading ? 'Saving...' : 'Next'}
          </button>
        </form>
      </div>
    </div>
  );
}
