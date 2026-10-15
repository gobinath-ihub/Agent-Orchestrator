const API_BASE = '/api';

async function request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || errorData.error || `Request failed with status ${response.status}`);
  }

  const text = await response.text();
  return text ? JSON.parse(text) : ({} as T);
}

function buildUrl(endpoint: string, params?: Record<string, string | undefined>): string {
  if (!params) return endpoint;
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, value);
    }
  }
  const qs = searchParams.toString();
  return qs ? `${endpoint}?${qs}` : endpoint;
}

export const apiClient = {
  getProjects: () => request(`${API_BASE}/projects`),
  createProject: (name: string) => request(`${API_BASE}/projects`, { method: 'POST', body: JSON.stringify({ name }) }),
  deleteProject: (id: string) => request(`${API_BASE}/projects/${id}`, { method: 'DELETE' }),
  createMission: (projectId: string, description: string) => 
    request(`${API_BASE}/missions`, { method: 'POST', body: JSON.stringify({ projectId, description }) }),
  getMissions: (projectId?: string) => request(buildUrl(`${API_BASE}/missions`, { projectId })),
  
  planGoal: (description: string, projectId?: string, missionId?: string, existingGoalId?: string) => 
    request(`${API_BASE}/plan`, { method: 'POST', body: JSON.stringify({ description, projectId, missionId, existingGoalId }) }),
    
  orchestrateGoal: (description: string, projectId?: string, missionId?: string, existingGoalId?: string) => 
    request(`${API_BASE}/goals`, { method: 'POST', body: JSON.stringify({ description, projectId, missionId, existingGoalId }) }),
    
  getOrchestrationRun: (runId: string) => 
    request(`${API_BASE}/orchestrate/${runId}`),
    
  executePlan: (plan: any) => 
    request(`${API_BASE}/execute`, { method: 'POST', body: JSON.stringify({ plan }) }),

  getGoals: (projectId?: string) => request(buildUrl(`${API_BASE}/goals`, { projectId })),
  createGoal: (description: string) => request(`${API_BASE}/goals`, { method: 'POST', body: JSON.stringify({ description }) }),
  
  getWorkflows: (projectId?: string) => request(buildUrl(`${API_BASE}/workflows`, { projectId })),
  
  getTasks: (projectId?: string) => request(buildUrl(`${API_BASE}/tasks`, { projectId })),
  getTask: (id: string) => request(`${API_BASE}/tasks/${id}`),
  createTask: (data: any) => request(`${API_BASE}/tasks`, { method: 'POST', body: JSON.stringify(data) }),
  
  getAgents: (projectId?: string) => request(buildUrl(`${API_BASE}/agents`, { projectId })),
  updateAgent: (id: string, data: any) => request(`${API_BASE}/agents/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteAgent: (id: string) => request(`${API_BASE}/agents/${id}`, { method: 'DELETE' }),
  
  getEvents: (projectId?: string) => request(buildUrl(`${API_BASE}/events`, { projectId })),
  
  getExecutions: (projectId?: string) => request(buildUrl(`${API_BASE}/executions`, { projectId })),
  
  getMessages: (agentId: string, taskId?: string) => request(buildUrl(`${API_BASE}/messages`, { agentId, taskId })),
  createMessage: (data: any) => request(`${API_BASE}/messages`, { method: 'POST', body: JSON.stringify(data) }),
};
