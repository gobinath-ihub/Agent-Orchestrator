import mongoose from "mongoose";
import { cSuiteAgent } from "./core/orchestrator/csuite";
import { TaskModel } from "./storage/schema";

async function test() {
  await mongoose.connect("mongodb://localhost:27017/orchestrator");
  
  // Find a task assigned to a C-Suite agent
  // We can just grab the first ready task
  const task = await TaskModel.findOne({ status: "ready" }).lean();
  
  if (!task) {
    console.log("No assigned task found.");
    process.exit(0);
  }

  console.log("Found task:", task.title, "assigned to:", task.assigneeAgentId);
  
  try {
    await cSuiteAgent.planTask(task.id, task.assigneeAgentId);
    console.log("Plan executed successfully!");
  } catch (err) {
    console.error("Error during planTask:", err);
  }
  
  process.exit(0);
}

test();
