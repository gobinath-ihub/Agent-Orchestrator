import { v4 as uuidv4 } from "uuid";

export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: number;
}

export interface Mission {
  id: string;
  projectId: string;
  statement: string;
  status: "ACTIVE" | "COMPLETED";
  createdAt: number;
}

export interface OrchestrationPlan {
  id: string;
  projectId: string;
  missionId: string;
  goal: string;
  decision: any; // CEODecision
  createdAt: number;
}

export class ContextStore {
  private static instance: ContextStore;
  
  private projects: Map<string, Project> = new Map();
  private missions: Map<string, Mission> = new Map();
  private plans: Map<string, OrchestrationPlan> = new Map();

  private constructor() {}

  public static getInstance(): ContextStore {
    if (!ContextStore.instance) {
      ContextStore.instance = new ContextStore();
    }
    return ContextStore.instance;
  }

  // Projects
  public createProject(name: string, description: string): Project {
    const id = uuidv4();
    const project: Project = { id, name, description, createdAt: Date.now() };
    this.projects.set(id, project);
    return project;
  }

  public getProject(id: string): Project | undefined {
    return this.projects.get(id);
  }

  // Missions
  public createMission(projectId: string, statement: string): Mission {
    const id = uuidv4();
    const mission: Mission = { id, projectId, statement, status: "ACTIVE", createdAt: Date.now() };
    this.missions.set(id, mission);
    return mission;
  }

  public getMission(id: string): Mission | undefined {
    return this.missions.get(id);
  }

  // Plans
  public savePlan(projectId: string, missionId: string, goal: string, decision: any): OrchestrationPlan {
    const id = uuidv4();
    const plan: OrchestrationPlan = { id, projectId, missionId, goal, decision, createdAt: Date.now() };
    this.plans.set(id, plan);
    return plan;
  }

  public getPlan(id: string): OrchestrationPlan | undefined {
    return this.plans.get(id);
  }
}
