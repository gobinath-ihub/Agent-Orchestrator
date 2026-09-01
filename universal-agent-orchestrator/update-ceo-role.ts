import { initDb, db } from "./storage/db";
import { agents } from "./storage/schema";
import { eq } from "drizzle-orm";

async function run() {
  initDb();
  await db.update(agents)
    .set({ role: "Chief Executive Officer" })
    .where(eq(agents.role, "Chief Executive Orchestrator"));
  console.log("Updated CEO roles in DB.");
}

run().catch(console.error);
