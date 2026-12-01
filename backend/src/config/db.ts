import mongoose from 'mongoose';
import { env } from './env';

mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGO_APP_URI, {
    autoCreate: false,
    autoIndex: false,
  });
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export interface DatabaseHealth {
  connected: boolean;
  replicaSet: string | null;
}

export async function getDatabaseHealth(): Promise<DatabaseHealth> {
  const db = mongoose.connection.db;
  if (mongoose.connection.readyState !== 1 || !db) {
    return { connected: false, replicaSet: null };
  }

  const hello = await db.command({ hello: 1 });
  const replicaSet = typeof hello.setName === 'string' ? hello.setName : null;

  return {
    connected: hello.ok === 1,
    replicaSet,
  };
}
