import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/orchestrator';

let isConnected = false;

export async function connectDb() {
  if (isConnected) return;
  
  try {
    await mongoose.connect(MONGODB_URI);
    isConnected = true;
    console.log('[DB] Connected to MongoDB at', MONGODB_URI);
  } catch (error) {
    console.error('[DB] Failed to connect to MongoDB:', error);
    throw error;
  }
}

// Dummy db object since everything currently imports 'db'. 
// As we refactor, files will stop using this.
export const db = mongoose.connection;

// Dummy initDb function to prevent crashes in places that still call it.
export async function initDb() {
  await connectDb();
}
