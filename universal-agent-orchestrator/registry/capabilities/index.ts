import { db } from "../../storage/db";
import { capabilities } from "../../storage/schema";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { Capability } from "../../adapters/contract";

export class CapabilityRegistry {
  async registerCapability(data: Omit<Capability, "id">) {
    // Check if it already exists
    const existing = await this.getCapability(data.name);
    if (existing) {
      return existing; // Reuse existing capability
    }

    const id = randomUUID();
    
    const [newCapability] = await db.insert(capabilities).values({
      id,
      name: data.name,
      description: data.description,
      inputSchema: JSON.stringify(data.inputSchema),
      outputSchema: data.outputSchema ? JSON.stringify(data.outputSchema) : null,
      createdAt: new Date(),
    }).returning();

    return newCapability;
  }

  async getCapability(name: string) {
    const rows = await db.select().from(capabilities).where(eq(capabilities.name, name));
    return rows[0] || null;
  }

  async listCapabilities() {
    return db.select().from(capabilities);
  }
}

export const capabilityRegistry = new CapabilityRegistry();
