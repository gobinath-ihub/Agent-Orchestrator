import React, { useState } from 'react';
import { useOnboarding } from '../../context/OnboardingContext';
import { apiClient } from '../../services/api';

export default function ProjectSetup({ onNext }: { onNext: () => void }) {
  const { setProject } = useOnboarding();
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    setLoading(true);
    setError(null);
    try {
      const project = await apiClient.createProject(name);
      setProject(project);
      onNext();
    } catch (err: any) {
      console.error(err);
      setError("Failed to connect to server. Is the backend running?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background">
      <div className="max-w-md w-full p-8 bg-card border border-border rounded-xl shadow-lg">
        <h1 className="text-2xl font-bold text-foreground mb-2 text-center">Let's set up your project</h1>
        <p className="text-muted-foreground mb-8 text-center">Create a new workspace for your AI C-Suite</p>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Project name</label>
            <input
              type="text"
              name="agy_project_name_field"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Acme Health Launch"
              className="w-full bg-background border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-primary outline-none transition-all"
              autoFocus
            />
          </div>
          
          {error && (
            <div className="text-red-500 text-sm font-medium bg-red-500/10 p-3 rounded-lg border border-red-500/20">
              {error}
            </div>
          )}
          
          <button
            type="submit"
            disabled={!name || loading}
            className="w-full bg-primary text-primary-foreground py-3 rounded-lg font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
          >
            {loading ? 'Creating...' : 'Next'}
          </button>
        </form>
      </div>
    </div>
  );
}
