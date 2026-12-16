import mongoose from 'mongoose';
import { env } from './env';

let memoryServer: { stop: () => Promise<boolean> } | null = null;

/**
 * Connects to MongoDB Atlas (via MONGODB_URI) or starts an in-memory MongoDB instance
 * when USE_IN_MEMORY_DB=true for isolated local testing.
 */
export async function connectDB(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  let uri = env.mongodbUri;

  if (env.useInMemoryDb) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create();
    memoryServer = mongod;
    uri = mongod.getUri();
    console.log('[DB] Using in-memory MongoDB instance for local development/testing');
  }

  await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB (${env.useInMemoryDb ? 'in-memory' : 'configured URI'})`);
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
