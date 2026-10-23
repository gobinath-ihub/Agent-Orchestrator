import { useState, useEffect } from 'react';
import { useOnboarding } from '../context/OnboardingContext';
import { apiClient } from '../services/api';
import { ChevronDown, Plus, Folder, Trash2, Zap } from 'lucide-react';
import { formatTokenScale } from '../services/tokens';

export default function ProjectSelector({ onNewProject }: { onNewProject: () => void }) {
  const { project, switchProject } = useOnboarding();
  const [projects, setProjects] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  const fetchProjects = () => {
    apiClient.getProjects().then(setProjects).catch(console.error);
  };

  useEffect(() => {
    fetchProjects();
    // Poll every 5s so token consumption updates live across all projects
    const interval = setInterval(fetchProjects, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchProjects();
    }
  }, [isOpen]);

  const handleSelect = (p: any) => {
    switchProject(p);
    setIsOpen(false);
  };

  const handleNewProject = () => {
    setIsOpen(false);
    onNewProject();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this project? This will delete all its agents, tasks, workflows, and token logs.')) {
      await apiClient.deleteProject(id);
      setProjects(projects.filter(p => p.id !== id));
      if (project?.id === id) {
        switchProject(null);
      }
    }
  };

  const currentProjectTokens = projects.find(p => p.id === project?.id)?.totalTokens ?? project?.totalTokens ?? 0;
  const currentScale = formatTokenScale(currentProjectTokens);

  return (
    <div className="relative mb-6 z-50">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between bg-card border border-border rounded-md px-3 py-2 text-left hover:bg-muted transition-colors shadow-sm"
      >
        <div className="flex items-center overflow-hidden flex-1 mr-2">
          <Folder className="w-4 h-4 mr-2 flex-shrink-0 text-muted-foreground" />
          <span className="truncate font-medium text-sm">
            {project ? project.name : 'Select a Project'}
          </span>
        </div>
        {project && (
          <span 
            className="text-[11px] font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded border border-primary/20 shrink-0 mr-1 flex items-center gap-1"
            title={`Real-Time: ${currentScale.exact} tokens (${currentScale.scaleTier})`}
          >
            <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
            {currentScale.compact}
          </span>
        )}
        <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0 ml-1" />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-1 bg-card border border-border rounded-md shadow-xl py-1 max-h-80 overflow-y-auto">
          <div className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center justify-between border-b border-border">
            <span>Switch Project</span>
            <span className="text-[10px] text-primary lowercase font-normal flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Tokens (K/M)
            </span>
          </div>
          <div className="py-1">
            {projects.map(p => {
              const totalTok = p.totalTokens || 0;
              const promptTok = p.totalPromptTokens || 0;
              const compTok = p.totalCompletionTokens || 0;
              const isSelected = project?.id === p.id;
              const pScale = formatTokenScale(totalTok);
              const inScale = formatTokenScale(promptTok);
              const outScale = formatTokenScale(compTok);

              return (
                <div 
                  key={p.id} 
                  className={`group relative flex items-center justify-between hover:bg-muted w-full px-3 py-2.5 text-sm transition-colors border-b border-border/40 last:border-0 ${isSelected ? 'bg-primary/5' : ''}`}
                >
                  <button
                    onClick={() => handleSelect(p)}
                    className="w-full text-left truncate pr-2 flex flex-col"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className={`truncate font-medium ${isSelected ? 'text-primary font-bold' : ''}`}>
                        {p.name}
                      </span>
                      <span 
                        className="text-[11px] font-mono font-semibold ml-2 shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted border border-border text-foreground group-hover:border-primary/30"
                        title={`Real-Time: ${pScale.exact} tokens (${pScale.scaleTier})`}
                      >
                        <Zap className="w-3 h-3 text-amber-500 fill-amber-500" />
                        {pScale.compact}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                      <span className="font-mono">{pScale.exact}</span>
                      <span>•</span>
                      <span>In: {inScale.compact}</span>
                      <span>•</span>
                      <span>Out: {outScale.compact}</span>
                      {isSelected && <span className="text-primary font-semibold ml-1">● Active</span>}
                    </div>
                  </button>
                  <div className="flex items-center space-x-1 shrink-0 ml-1">
                    <button 
                      onClick={(e) => { e.stopPropagation(); handleDelete(p.id); }} 
                      className="text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/10 transition-opacity"
                      title="Delete Project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          
          <div className="h-px bg-border my-1" />
          
          <button
            onClick={handleNewProject}
            className="w-full text-left px-3 py-2 text-sm text-primary hover:bg-muted flex items-center font-medium"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create New Project
          </button>
        </div>
      )}
    </div>
  );
}
