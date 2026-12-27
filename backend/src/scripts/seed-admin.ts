import bcrypt from 'bcryptjs';
import { mongo } from 'mongoose';
import { z } from 'zod';
import { seedTarget } from './database-target';

export function getAdminEmail() {
  const email = z.string().trim().email().toLowerCase().parse(process.env.SEED_ADMIN_EMAIL ?? 'admin@jobutt.edu.vn');
  if (email.endsWith('@jobutt-seed.vn')) throw new Error('Email ADMIN trùng miền dành cho dữ liệu mẫu.');
  return email;
}

export function seedPassword(key: string) {
  const password = process.env[key];
  if (!password || password.trim().length < 10 || Buffer.byteLength(password) > 72) {
    throw new Error(`${key} cần ít nhất 10 ký tự và tối đa 72 byte.`);
  }
  return password;
}

export async function ensureAdmin(db: mongo.Db) {
  const email = getAdminEmail();
  const users = db.collection('users');
  const existing = await users.findOne({ email }, { projection: { role: 1, status: 1 } });
  if (existing) {
    if (existing.role !== 'ADMIN' || existing.status !== 'ACTIVE') {
      throw new Error('Email ADMIN đã thuộc tài khoản khác hoặc đang bị khóa.');
    }
    return existing._id;
  }
  const indexes = await users.indexes();
  if (!indexes.some((i) => i.name === 'uq_users_email' && i.unique)) {
    throw new Error('Thiếu ràng buộc email duy nhất. Hãy chạy migrate:up trước khi seed.');
  }
  const now = new Date();
  const result = await users.insertOne({
    email,
    password_hash: await bcrypt.hash(seedPassword('SEED_ADMIN_PASSWORD'), 12),
    full_name: process.env.SEED_ADMIN_NAME?.trim() || 'Quản Trị Viên JobUTT',
    role: 'ADMIN',
    status: 'ACTIVE',
    email_verified: true,
    company_id: null,
    created_at: now,
    updated_at: now,
  });
  return result.insertedId;
}

export async function withSeedDatabase(
  reset: boolean,
  confirm: string | undefined,
  action: (db: mongo.Db) => Promise<void>
) {
  const { env } = await import('../config/env');
  const name = seedTarget(env.MONGO_APP_URI, reset, confirm);
  const client = new mongo.MongoClient(env.MONGO_APP_URI);
  try {
    const db = client.db();
    if (db.databaseName !== name) throw new Error('Sai database đích.');
    await action(db);
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  void withSeedDatabase(false, undefined, async (db) => {
    if (process.argv.length > 2) throw new Error('seed:admin không nhận tham số.');
    await ensureAdmin(db);
    console.log(`[seed:admin] ADMIN đã sẵn sàng trên ${db.databaseName}.`);
  }).catch((err) => {
    console.error('[seed:admin] Failed:', err.message);
    process.exitCode = 1;
  });
}
