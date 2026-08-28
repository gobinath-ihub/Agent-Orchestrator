import { EventEmitter } from "events";
import { db } from "../../storage/db";
import { events as eventsTable } from "../../storage/schema";
import { SystemEvent } from "../../adapters/contract";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";

class EventEngine extends EventEmitter {
  constructor() {
    super();
    // In a production system, this could poll the database for unhandled events,
    // or use a real message queue like BullMQ.
    // For this standalone runtime, we emit locally and also persist to the DB.
  }

  async publish(event: Omit<SystemEvent, "id" | "timestamp">) {
    const id = randomUUID();
    const now = new Date();

    const fullEvent: SystemEvent = {
      id,
      ...event,
      timestamp: now,
    };

    // 1. Persist the event
    await db.insert(eventsTable).values({
      id,
      type: event.type,
      payload: JSON.stringify(event.payload),
      status: "pending",
      createdAt: now,
    });

    // 2. Emit the event locally for immediate async processing
    // The Execution Engine or Task Engine will listen to this.
    console.log(`Publishing event: ${event.type}`);
    this.emit(event.type, fullEvent);

    return id;
  }

  async markProcessed(eventId: string) {
    await db.update(eventsTable)
      .set({ status: "processed", processedAt: new Date() })
      .where(eq(eventsTable.id, eventId));
  }

  async markFailed(eventId: string) {
    await db.update(eventsTable)
      .set({ status: "failed", processedAt: new Date() })
      .where(eq(eventsTable.id, eventId));
  }
}

export const eventEngine = new EventEngine();
