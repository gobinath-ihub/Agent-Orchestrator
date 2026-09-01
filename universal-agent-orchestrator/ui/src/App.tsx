import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { Activity, LayoutDashboard, Network, Users } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Agents from './pages/Agents';
import Tasks from './pages/Tasks';
import ActivityFeed from './pages/Activity';
import AgentWorkspace from './pages/AgentWorkspace';
import TaskWorkspace from './pages/TaskWorkspace';
import OnboardingFlow from './pages/onboarding/OnboardingFlow';
import { OnboardingProvider, useOnboarding } from './context/OnboardingContext';
import ProjectSelector from './components/ProjectSelector';
import { apiClient } from './services/api';

function Layout({ children, onNewProject }: { children: React.ReactNode, onNewProject: () => void }) {
  const location = useLocation();
  const { project } = useOnboarding();
  const [agents, setAgents] = useState<any[]>([]);

  useEffect(() => {
    if (project?.id) {
      apiClient.getAgents(project.id).then(setAgents).catch(console.error);
    }
  }, [project?.id]);

  const links = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/agents', label: 'Agents', icon: Users },
    { to: '/tasks', label: 'Tasks', icon: Network },
    { to: '/activity', label: 'Activity', icon: Activity },
  ];

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* Sidebar */}
      <div className="w-64 border-r border-border bg-card flex flex-col">
        <div className="p-6 pb-2">
          <h1 className="text-xl font-bold tracking-wider text-primary mb-6">AGENT<br/>ORCHESTRATOR</h1>
          <ProjectSelector onNewProject={onNewProject} />
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          <div className="px-6 py-2">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1">Views</p>
          </div>
          {links.map((link) => {
            const Icon = link.icon;
            const active = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={`flex items-center px-6 py-2.5 transition-colors text-sm ${
                  active ? 'bg-muted/50 border-r-4 border-primary text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <Icon className="w-4 h-4 mr-3" />
                <span className="font-medium">{link.label}</span>
              </Link>
            )
          })}
          

        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        {children}
      </div>
    </div>
  );
}

function MainApp() {
  const { plan, project, clearOnboarding } = useOnboarding();
  
  // We are creating a new project if there is no project selected,
  // OR if we are in the middle of onboarding (plan is not yet created for the current session's new project).
  // However, if we switch to an existing project, plan will be null, but we don't want to restart onboarding.
  // To distinguish, we can track if the user explicitly clicked "Create New Project"
  const [isCreating, setIsCreating] = React.useState(!project);

  // If a new plan is generated, we've finished creating
  React.useEffect(() => {
    if (plan) {
      setIsCreating(false);
    }
  }, [plan]);

  const handleNewProject = () => {
    clearOnboarding();
    setIsCreating(true);
  };

  if (isCreating) {
    return <OnboardingFlow onComplete={() => setIsCreating(false)} />;
  }

  return (
    <Layout onNewProject={handleNewProject}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/agents" element={<Agents />} />
        <Route path="/workspace/:agentId" element={<AgentWorkspace />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/tasks/:taskId" element={<TaskWorkspace />} />
        <Route path="/activity" element={<ActivityFeed />} />
      </Routes>
    </Layout>
  );
}

function App() {
  return (
    <BrowserRouter>
      <OnboardingProvider>
        <MainApp />
      </OnboardingProvider>
    </BrowserRouter>
  )
}

export default App;
