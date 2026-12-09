import mongoose, { Connection } from 'mongoose';
import { env } from './env';

mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);

let reportConnection: Connection | null = null;

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGO_APP_URI, {
    autoCreate: false,
    autoIndex: false,
  });

  if (!reportConnection || reportConnection.readyState === 0) {
    reportConnection = await mongoose
      .createConnection(env.MONGO_REPORT_URI, {
        autoCreate: false,
        autoIndex: false,
      })
      .asPromise();
  }
}

export function getReportConnection(): Connection {
  if (!reportConnection || reportConnection.readyState !== 1) {
    throw new Error('Read-only report MongoDB connection (jobutt_report_ro) is not ready');
  }
  return reportConnection;
}

export async function disconnectDatabase(): Promise<void> {
  if (reportConnection) {
    await reportConnection.close();
    reportConnection = null;
  }
  await mongoose.disconnect();
}

export interface DatabaseHealth {
  connected: boolean;
  reportConnected: boolean;
  replicaSet: string | null;
}

export async function getDatabaseHealth(): Promise<DatabaseHealth> {
  const db = mongoose.connection.db;
  if (mongoose.connection.readyState !== 1 || !db) {
    return { connected: false, reportConnected: false, replicaSet: null };
  }

  const hello = await db.command({ hello: 1 });
  const replicaSet = typeof hello.setName === 'string' ? hello.setName : null;

  return {
    connected: hello.ok === 1,
    reportConnected: reportConnection?.readyState === 1,
    replicaSet,
  };
}
