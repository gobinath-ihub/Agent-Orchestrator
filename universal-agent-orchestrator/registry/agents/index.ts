import { AgentModel } from "../../storage/schema";
import { randomUUID } from "crypto";

export interface CreateAgentOptions {
  projectId?: string;
  name: string;
  role?: string;
  type?: string;
  isDefault?: boolean;
  status?: string;
  reportsTo?: string;
  adapterType: string;
  adapterConfig?: Record<string, unknown>;
  systemInstructions?: string;
  capabilities?: string[];
  orchestrationId?: string;
  parentAgentId?: string;
  responsibility?: string;
  identityKey?: string;
}

export interface UpdateAgentOptions {
  name?: string;
  role?: string;
  type?: string;
  isDefault?: boolean;
  status?: string;
  reportsTo?: string;
  capabilities?: string[];
  systemInstructions?: string;
  adapterConfig?: Record<string, unknown>;
}

export class AgentService {
  async getAgent(id: string) {
    return await AgentModel.findOne({ id }).lean();
  }

  async listAgents() {
    return await AgentModel.find().lean();
  }

  async createAgent(data: CreateAgentOptions) {
    if (data.reportsTo) {
      const manager = await this.getAgent(data.reportsTo);
      if (!manager) {
        throw new Error("Manager agent not found");
      }
    }

    if (data.identityKey) {
      const existing = await AgentModel.findOne({ identityKey: data.identityKey }).lean();
      if (existing) {
         console.log(`[AGENT] Existing agent found - reusing (identityKey: ${data.identityKey})`);
         return existing;
      }
    }

    const id = randomUUID();
    const now = new Date();

    console.log(`[AGENT] Creating new agent: ${data.name} / ${data.role}`);

    const newAgent = await AgentModel.create({
      id,
      identityKey: data.identityKey,
      projectId: data.projectId || null,
      name: data.name,
      role: data.role || "general",
      type: data.type || "worker",
      isDefault: data.isDefault || false,
      status: data.status || "idle",
      reportsTo: data.reportsTo || null,
      adapterType: data.adapterType,
      adapterConfig: JSON.stringify(data.adapterConfig || {}),
      systemInstructions: data.systemInstructions || null,
      capabilities: JSON.stringify(data.capabilities || []),
      orchestrationId: data.orchestrationId || null,
      parentAgentId: data.parentAgentId || null,
      responsibility: data.responsibility || null,
      createdAt: now,
      updatedAt: now,
    });

    return newAgent.toObject();
  }

  async updateAgent(id: string, data: UpdateAgentOptions) {
    const existing = await this.getAgent(id);
    if (!existing) {
      throw new Error("Agent not found");
    }

    if (data.reportsTo) {
      await this.assertNoCycle(id, data.reportsTo);
    }

    const updates: any = { updatedAt: new Date() };
    if (data.name !== undefined) updates.name = data.name;
    if (data.role !== undefined) updates.role = data.role;
    if (data.type !== undefined) updates.type = data.type;
    if (data.isDefault !== undefined) updates.isDefault = data.isDefault;
    if (data.status !== undefined) updates.status = data.status;
    if (data.reportsTo !== undefined) updates.reportsTo = data.reportsTo;
    if (data.capabilities !== undefined) updates.capabilities = JSON.stringify(data.capabilities);
    if (data.systemInstructions !== undefined) updates.systemInstructions = data.systemInstructions;
    if (data.adapterConfig !== undefined) updates.adapterConfig = JSON.stringify(data.adapterConfig);

    await AgentModel.updateOne({ id }, { $set: updates });
    return await this.getAgent(id);
  }

  async deleteAgent(id: string) {
    return this.updateAgent(id, { status: "offline" });
  }

  private async assertNoCycle(agentId: string, reportsTo: string) {
    if (reportsTo === agentId) {
      throw new Error("Agent cannot report to itself");
    }

    let cursor: string | null = reportsTo;
    while (cursor) {
      if (cursor === agentId) {
        throw new Error("Reporting relationship would create cycle");
      }
      const next = await this.getAgent(cursor);
      cursor = next?.reportsTo || null;
    }
  }
}

export const agentService = new AgentService();
