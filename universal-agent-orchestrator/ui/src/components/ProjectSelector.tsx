import React, { useState, useEffect } from 'react';
import { useOnboarding } from '../context/OnboardingContext';
import { apiClient } from '../services/api';
import { ChevronDown, Plus, Folder, Trash2 } from 'lucide-react';

export default function ProjectSelector({ onNewProject }: { onNewProject: () => void }) {
  const { project, switchProject } = useOnboarding();
  const [projects, setProjects] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // Fetch all projects to populate the dropdown
    apiClient.getProjects().then(setProjects).catch(console.error);
  }, [isOpen]); // Fetch when opening to get the latest list

  const handleSelect = (p: any) => {
    switchProject(p);
    setIsOpen(false);
  };

  const handleNewProject = () => {
    setIsOpen(false);
    onNewProject();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this project? This will delete all its agents, tasks, and workflows.')) {
      await apiClient.deleteProject(id);
      setProjects(projects.filter(p => p.id !== id));
      if (project?.id === id) {
        switchProject(null);
      }
    }
  };

  return (
    <div className="relative mb-6 z-50">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between bg-card border border-border rounded-md px-3 py-2 text-left hover:bg-muted transition-colors"
      >
        <div className="flex items-center overflow-hidden">
          <Folder className="w-4 h-4 mr-2 flex-shrink-0 text-muted-foreground" />
          <span className="truncate font-medium text-sm">
            {project ? project.name : 'Select a Project'}
          </span>
        </div>
        <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0 ml-2" />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-1 bg-card border border-border rounded-md shadow-lg py-1 max-h-64 overflow-y-auto">
          <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Switch Project
          </div>
          {projects.map(p => (
            <div key={p.id} className="group relative flex items-center justify-between hover:bg-muted w-full px-3 py-2 text-sm">
              <button
                onClick={() => handleSelect(p)}
                className="w-full text-left truncate pr-8"
              >
                <span className="truncate">{p.name}</span>
              </button>
              <div className="flex items-center space-x-2">
                {project?.id === p.id && <span className="text-primary text-xs">✓</span>}
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }} 
                  className="text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10"
                  title="Delete Project"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          
          <div className="h-px bg-border my-1" />
          
          <button
            onClick={handleNewProject}
            className="w-full text-left px-3 py-2 text-sm text-primary hover:bg-muted flex items-center"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create New Project
          </button>
        </div>
      )}
    </div>
  );
}
