import { getDatabaseHealth } from '../config/db';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  database: 'connected' | 'disconnected';
  replicaSet: string | null;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const dbHealth = await getDatabaseHealth();
  return {
    status: dbHealth.connected ? 'ok' : 'degraded',
    database: dbHealth.connected ? 'connected' : 'disconnected',
    replicaSet: dbHealth.replicaSet,
  };
}
