import { CapabilityModel } from "../../storage/schema";
import { randomUUID } from "crypto";
import { Capability } from "../../adapters/contract";

export class CapabilityRegistry {
  async registerCapability(data: Omit<Capability, "id">) {
    // Check if it already exists
    const existing = await this.getCapability(data.name);
    if (existing) {
      return existing; // Reuse existing capability
    }

    const id = randomUUID();
    
    const newCapability = await CapabilityModel.create({
      id,
      name: data.name,
      description: data.description,
      inputSchema: JSON.stringify(data.inputSchema),
      outputSchema: data.outputSchema ? JSON.stringify(data.outputSchema) : null,
      createdAt: new Date(),
    });

    return newCapability.toObject();
  }

  async getCapability(name: string) {
    return await CapabilityModel.findOne({ name }).lean();
  }

  async listCapabilities() {
    return await CapabilityModel.find().lean();
  }
}

export const capabilityRegistry = new CapabilityRegistry();
