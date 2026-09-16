import { EventEmitter } from "events";
import { EventModel, GoalModel, TaskModel } from "../../storage/schema";
import { SystemEvent } from "../../adapters/contract";
import { randomUUID } from "crypto";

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

    let pId = (event as any).projectId || (event.payload as any)?.projectId;
    if (!pId && (event.payload as any)?.goalId) {
      const goal = await GoalModel.findOne({ id: (event.payload as any).goalId }).lean();
      if (goal) pId = goal.projectId;
    }
    if (!pId && (event.payload as any)?.taskId) {
      const task = await TaskModel.findOne({ id: (event.payload as any).taskId }).lean();
      if (task) pId = task.projectId;
    }

    // 1. Persist the event
    await EventModel.create({
      id,
      projectId: pId || null,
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
    await EventModel.updateOne(
      { id: eventId },
      { $set: { status: "processed", processedAt: new Date() } }
    );
  }

  async markFailed(eventId: string) {
    await EventModel.updateOne(
      { id: eventId },
      { $set: { status: "failed", processedAt: new Date() } }
    );
  }
}

export const eventEngine = new EventEngine();
