import { mongo } from 'mongoose';

export const COLLECTIONS = [
  'companies', 'users', 'resumes', 'jobs', 'applications', 'saved_jobs', 'interviews',
] as const;

// Parsing options with the driver does not open a connection. Reject Mongo's
// implicit "test" database, conflicting URIs and system databases up front.
export function databaseTarget(...uris: string[]) {
  const connections = uris.map((uri) => new mongo.MongoClient(uri).options);
  const database = connections[0].dbName;
  if (!/^jobutt_[a-z0-9_]+$/.test(database) || connections.some((c) => c.dbName !== database)) {
    throw new Error('Các URI phải chỉ rõ cùng một database jobutt_*.');
  }
  const local = connections.every((c) => !c.srvHost && !c.proxyHost && c.hosts.length > 0 &&
    c.hosts.every((addr) => ['127.0.0.1', 'localhost', '::1'].includes(addr.host ?? '')));
  return {
    database,
    local,
    demo: /^jobutt_(demo|test)(_[a-z0-9_]+)?$/.test(database),
    test: /^jobutt_test(_[a-z0-9_]+)?$/.test(database),
  };
}

export function seedTarget(uri: string, reset: boolean, confirm?: string) {
  const target = databaseTarget(uri);
  if (process.env.NODE_ENV === 'production' ||
      !(target.demo || (target.local && target.database === 'jobutt_db'))) {
    throw new Error('Seed chỉ áp dụng cho jobutt_demo*, jobutt_test* hoặc jobutt_db cục bộ, ngoài production.');
  }
  if (reset && (!target.demo || confirm !== target.database)) {
    throw new Error('Chỉ reset DB demo/test với --confirm=<tên_database_chính_xác>.');
  }
  return target.database;
}
