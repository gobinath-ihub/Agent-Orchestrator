import { connectDb } from "./storage/db";
import { AgentModel } from "./storage/schema";

async function run() {
  await connectDb();
  await AgentModel.updateMany(
    { role: "Chief Executive Orchestrator" },
    { $set: { role: "Chief Executive Officer" } }
  );
  console.log("Updated CEO roles in DB.");
  process.exit(0);
}

run().catch(console.error);
