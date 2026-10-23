import axios from 'axios';

const API_BASE = '/api';

export const apiClient = {
  getProjects: () => axios.get(`${API_BASE}/projects`).then(res => res.data),
  createProject: (name: string) => axios.post(`${API_BASE}/projects`, { name }).then(res => res.data),
  deleteProject: (id: string) => axios.delete(`${API_BASE}/projects/${id}`).then(res => res.data),
  createMission: (projectId: string, description: string) => axios.post(`${API_BASE}/missions`, { projectId, description }).then(res => res.data),
  getMissions: (projectId?: string) => axios.get(`${API_BASE}/missions`, { params: { projectId } }).then(res => res.data),
  
  planGoal: (description: string, projectId?: string, missionId?: string, existingGoalId?: string) => 
    axios.post(`${API_BASE}/plan`, { description, projectId, missionId, existingGoalId }).then(res => res.data),
    
  orchestrateGoal: (description: string, projectId?: string, missionId?: string, existingGoalId?: string) => 
    axios.post(`${API_BASE}/goals`, { description, projectId, missionId, existingGoalId }).then(res => res.data),
    
  getOrchestrationRun: (runId: string) => 
    axios.get(`${API_BASE}/orchestrate/${runId}`).then(res => res.data),
    
  executePlan: (plan: any) => 
    axios.post(`${API_BASE}/execute`, { plan }).then(res => res.data),

  getGoals: (projectId?: string) => axios.get(`${API_BASE}/goals`, { params: { projectId } }).then(res => res.data),
  createGoal: (description: string) => axios.post(`${API_BASE}/goals`, { description }).then(res => res.data),
  
  getWorkflows: (projectId?: string) => axios.get(`${API_BASE}/workflows`, { params: { projectId } }).then(res => res.data),
  
  getTasks: (projectId?: string) => axios.get(`${API_BASE}/tasks`, { params: { projectId } }).then(res => res.data),
  getTask: (id: string) => axios.get(`${API_BASE}/tasks/${id}`).then(res => res.data),
  createTask: (data: any) => axios.post(`${API_BASE}/tasks`, data).then(res => res.data),
  
  getAgents: (projectId?: string) => axios.get(`${API_BASE}/agents`, { params: { projectId } }).then(res => res.data),
  updateAgent: (id: string, data: any) => axios.put(`${API_BASE}/agents/${id}`, data).then(res => res.data),
  deleteAgent: (id: string) => axios.delete(`${API_BASE}/agents/${id}`).then(res => res.data),
  
  getEvents: (projectId?: string) => axios.get(`${API_BASE}/events`, { params: { projectId } }).then(res => res.data),
  
  getExecutions: (projectId?: string) => axios.get(`${API_BASE}/executions`, { params: { projectId } }).then(res => res.data),
  
  getMessages: (agentId: string, taskId?: string) => axios.get(`${API_BASE}/messages`, { params: { agentId, taskId } }).then(res => res.data),
  createMessage: (data: any) => axios.post(`${API_BASE}/messages`, data).then(res => res.data),

  // Real-time Token Tracking
  getProjectTokens: (projectId: string) => axios.get(`${API_BASE}/projects/${projectId}/tokens`).then(res => res.data),
  getAllProjectsTokens: () => axios.get(`${API_BASE}/tokens/all`).then(res => res.data),
  getSystemTokens: () => axios.get(`${API_BASE}/tokens/system`).then(res => res.data),
};

