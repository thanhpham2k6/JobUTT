import { getDatabaseHealth } from '../config/db';

export interface HealthStatus {
  status: 'ok' | 'degraded';
  database: 'connected' | 'disconnected';
  reportDatabase: 'connected' | 'disconnected';
  replicaSet: string | null;
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const dbHealth = await getDatabaseHealth();
  const isHealthy = dbHealth.connected && dbHealth.reportConnected;
  return {
    status: isHealthy ? 'ok' : 'degraded',
    database: dbHealth.connected ? 'connected' : 'disconnected',
    reportDatabase: dbHealth.reportConnected ? 'connected' : 'disconnected',
    replicaSet: dbHealth.replicaSet,
  };
}
