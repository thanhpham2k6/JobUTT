import mongoose, { ClientSession } from 'mongoose';

interface MongoTransactionError extends Error {
  code?: number;
  errorLabels?: string[];
  hasErrorLabel?: (label: string) => boolean;
}

function isTransientTransactionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const mongoErr = err as MongoTransactionError;
  if (typeof mongoErr.hasErrorLabel === 'function') {
    if (
      mongoErr.hasErrorLabel('TransientTransactionError') ||
      mongoErr.hasErrorLabel('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  if (Array.isArray(mongoErr.errorLabels)) {
    if (
      mongoErr.errorLabels.includes('TransientTransactionError') ||
      mongoErr.errorLabels.includes('UnknownTransactionCommitResult')
    ) {
      return true;
    }
  }
  return mongoErr.code === 112; // WriteConflict
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Chạy một khối thao tác Multi-Document ACID Transaction trên MongoDB Replica Set rs0
 * (kết nối jobutt_app_rw) với snapshot readConcern, majority writeConcern và tự động
 * retry khi gặp WriteConflict / TransientTransactionError trong tình huống đồng thời cao.
 */
export async function runInTransaction<T>(
  work: (session: ClientSession) => Promise<T>,
  maxAttempts = 25
): Promise<T> {
  let attempt = 0;

  while (true) {
    attempt += 1;
    const session = await mongoose.startSession();
    try {
      let result!: T;
      await session.withTransaction(
        async () => {
          result = await work(session);
        },
        {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority' },
        }
      );
      return result;
    } catch (err) {
      if (isTransientTransactionError(err) && attempt < maxAttempts) {
        const backoffMs = Math.min(200, 10 * attempt) + Math.floor(Math.random() * 40);
        await sleep(backoffMs);
        continue;
      }
      throw err;
    } finally {
      await session.endSession();
    }
  }
}
