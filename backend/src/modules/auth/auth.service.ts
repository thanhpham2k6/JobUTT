import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { IUserDocument, UserModel } from '../../models/user.model';
import { AppError } from '../../utils/app-error';
import { LoginInput, RegisterInput } from './auth.schema';

const SALT_ROUNDS = 10;
const JWT_EXPIRES_IN = '7d';

export interface SafeUser {
  _id: string;
  email: string;
  full_name: string;
  role: IUserDocument['role'];
  status: IUserDocument['status'];
  company_id: string | null;
  created_at: Date;
  updated_at: Date;
}

function toSafeUser(doc: {
  _id: { toString(): string };
  email: string;
  full_name: string;
  role: IUserDocument['role'];
  status: IUserDocument['status'];
  company_id: { toString(): string } | null;
  created_at: Date;
  updated_at: Date;
}): SafeUser {
  return {
    _id: doc._id.toString(),
    email: doc.email,
    full_name: doc.full_name,
    role: doc.role,
    status: doc.status,
    company_id: doc.company_id ? doc.company_id.toString() : null,
    created_at: doc.created_at,
    updated_at: doc.updated_at,
  };
}

function signAccessToken(userId: string, role: IUserDocument['role']): string {
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

export async function registerUser(input: RegisterInput): Promise<{
  access_token: string;
  user: SafeUser;
}> {
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  const created = await UserModel.create({
    email: input.email.toLowerCase(),
    password_hash: passwordHash,
    full_name: input.full_name,
    role: input.role,
    status: 'ACTIVE',
    company_id: null,
  });

  const user = toSafeUser(created);
  const access_token = signAccessToken(user._id, user.role);

  return { access_token, user };
}

export async function loginUser(input: LoginInput): Promise<{
  access_token: string;
  user: SafeUser;
}> {
  const userDoc = await UserModel.findOne({ email: input.email.toLowerCase() });

  if (!userDoc) {
    throw new AppError('Email hoặc mật khẩu không đúng', 401, 'INVALID_CREDENTIALS');
  }

  const isMatch = await bcrypt.compare(input.password, userDoc.password_hash);
  if (!isMatch) {
    throw new AppError('Email hoặc mật khẩu không đúng', 401, 'INVALID_CREDENTIALS');
  }

  if (userDoc.status !== 'ACTIVE') {
    throw new AppError(
      'Tài khoản đã bị khóa bởi quản trị viên',
      403,
      'ACCOUNT_LOCKED'
    );
  }

  const user = toSafeUser(userDoc);
  const access_token = signAccessToken(user._id, user.role);

  return { access_token, user };
}

export async function getCurrentUser(userId: string): Promise<SafeUser> {
  const userDoc = await UserModel.findById(userId).select('-password_hash').lean();
  if (!userDoc) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'USER_NOT_FOUND');
  }

  return toSafeUser(userDoc);
}
