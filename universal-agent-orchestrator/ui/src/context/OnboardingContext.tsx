import React, { createContext, useContext, useState, useEffect } from 'react';

type Project = { id: string; name: string; totalTokens?: number; totalPromptTokens?: number; totalCompletionTokens?: number };
type Mission = { id: string; projectId: string; description: string };
export type Plan = { requiredCapabilities: string[]; tasks: any[]; goalId?: string; agents?: any[]; analysis?: any };

interface OnboardingContextType {
  project: Project | null;
  mission: Mission | null;
  goal: string | null;
  plan: Plan | null;
  
  setProject: (p: Project) => void;
  setMission: (m: Mission) => void;
  setGoal: (g: string) => void;
  setPlan: (p: Plan | null) => void;
  
  clearOnboarding: () => void;
  switchProject: (p: Project | null) => void;
}

export const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<Project | null>(() => {
    const saved = localStorage.getItem('agy_project');
    return saved ? JSON.parse(saved) : null;
  });
  
  const [mission, setMission] = useState<Mission | null>(() => {
    const saved = localStorage.getItem('agy_mission');
    return saved ? JSON.parse(saved) : null;
  });
  
  const [goal, setGoal] = useState<string | null>(() => {
    return localStorage.getItem('agy_goal') || null;
  });

  const [plan, setPlanState] = useState<Plan | null>(() => {
    const saved = localStorage.getItem('agy_plan');
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    if (project) localStorage.setItem('agy_project', JSON.stringify(project));
    else localStorage.removeItem('agy_project');
  }, [project]);

  useEffect(() => {
    if (mission) localStorage.setItem('agy_mission', JSON.stringify(mission));
    else localStorage.removeItem('agy_mission');
  }, [mission]);

  useEffect(() => {
    if (goal) localStorage.setItem('agy_goal', goal);
    else localStorage.removeItem('agy_goal');
  }, [goal]);

  useEffect(() => {
    if (plan) localStorage.setItem('agy_plan', JSON.stringify(plan));
    else localStorage.removeItem('agy_plan');
  }, [plan]);

  const setPlan = (p: Plan | null) => {
    setPlanState(p);
  }

  const clearOnboarding = () => {
    setProject(null);
    setMission(null);
    setGoal(null);
    setPlan(null);
    localStorage.clear();
  };

  const switchProject = (p: Project | null) => {
    setProject(p);
    // Ideally we would fetch the mission here, but for now we can just clear it to let the Dashboard handle it or just clear it.
    // If we switch project, we bypass the onboarding flow.
    setMission(null);
    setGoal(null);
    setPlan(null);
  }

  return (
    <OnboardingContext.Provider value={{ project, mission, goal, plan, setProject, setMission, setGoal, setPlan, clearOnboarding, switchProject }}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (context === undefined) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
