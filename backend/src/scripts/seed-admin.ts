import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { UserModel } from '../models/user.model';

const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL || 'admin@jobutt.edu.vn').toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456';
const ADMIN_FULL_NAME = process.env.SEED_ADMIN_NAME || 'Quản Trị Viên JobUTT';

async function seedAdmin(): Promise<void> {
  await connectDatabase();

  const existing = await UserModel.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    console.log(`[seed:admin] Admin account already exists: ${ADMIN_EMAIL} (id=${existing._id})`);
    return;
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const created = await UserModel.create({
    email: ADMIN_EMAIL,
    password_hash: passwordHash,
    full_name: ADMIN_FULL_NAME,
    role: 'ADMIN',
    status: 'ACTIVE',
    company_id: null,
  });

  console.log(`[seed:admin] Created default ADMIN account: ${created.email} (id=${created._id})`);
}

seedAdmin()
  .catch((err) => {
    console.error('[seed:admin] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
