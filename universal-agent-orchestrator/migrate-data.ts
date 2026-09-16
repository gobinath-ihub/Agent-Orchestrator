import Database from "better-sqlite3";
import { connectDb } from "./storage/db";
import { 
  ProjectModel, 
  AgentModel, 
  GoalModel, 
  WorkflowModel, 
  TaskModel, 
  CapabilityModel, 
  ActivityLogModel, 
  EventModel, 
  ContextModel, 
  OrchestrationRunModel, 
  MessageModel, 
  MissionModel 
} from "./storage/schema";

async function migrate() {
  console.log("Connecting to MongoDB...");
  await connectDb();

  console.log("Opening SQLite database...");
  const sqlite = new Database("../orchestrator.db");

  // Helper to convert snake_case to camelCase
  function snakeToCamel(obj: any): any {
    if (obj === null || typeof obj !== "object") return obj;
    const result: any = {};
    for (const key of Object.keys(obj)) {
      const camelKey = key.replace(/([-_][a-z])/g, group =>
        group.toUpperCase().replace('-', '').replace('_', '')
      );
      // For timestamps, convert integer to Date object
      if ((camelKey === "createdAt" || camelKey === "updatedAt" || camelKey === "startedAt" || camelKey === "completedAt") && typeof obj[key] === "number") {
        result[camelKey] = new Date(obj[key] * 1000); // SQLite stored as unix timestamp
      } else {
        result[camelKey] = obj[key];
      }
    }
    return result;
  }

  // Helper to migrate a table
  async function migrateTable(tableName: string, MongoModel: any) {
    try {
      const rows = sqlite.prepare(`SELECT * FROM ${tableName}`).all();
      console.log(`Migrating ${rows.length} rows from ${tableName}...`);
      
      for (const row of rows as any[]) {
        try {
          const mappedRow = snakeToCamel(row);
          await MongoModel.updateOne({ id: mappedRow.id }, { $set: mappedRow }, { upsert: true });
        } catch (e: any) {
          console.error(`Failed to migrate row ${row.id} in ${tableName}:`, e.message);
        }
      }
      console.log(`✅ Successfully migrated ${tableName}`);
    } catch (e: any) {
      if (e.message.includes("no such table")) {
        console.warn(`⚠️ Table ${tableName} does not exist in SQLite.`);
      } else {
        console.error(`Error migrating ${tableName}:`, e);
      }
    }
  }

  // Migrate all relevant tables
  await migrateTable("projects", ProjectModel);
  await migrateTable("missions", MissionModel);
  await migrateTable("agents", AgentModel);
  await migrateTable("goals", GoalModel);
  await migrateTable("workflows", WorkflowModel);
  await migrateTable("tasks", TaskModel);
  await migrateTable("capabilities", CapabilityModel);
  await migrateTable("activity_logs", ActivityLogModel);
  await migrateTable("events", EventModel);
  await migrateTable("contexts", ContextModel);
  await migrateTable("orchestration_runs", OrchestrationRunModel);
  await migrateTable("messages", MessageModel);

  console.log("🎉 Data Migration Complete!");
  process.exit(0);
}

migrate().catch(err => {
  console.error("Migration failed:", err);
  process.exit(1);
});
