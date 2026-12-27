import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { IUserDocument, UserModel } from '../../models/user.model';
import { AppError } from '../../utils/app-error';
import { EmailSendResult, sendVerificationEmail } from '../../utils/mailer';
import { LoginInput, RegisterInput } from './auth.schema';

const SALT_ROUNDS = 10;
const JWT_EXPIRES_IN = '7d';
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export interface SafeUser {
  _id: string;
  email: string;
  full_name: string;
  role: IUserDocument['role'];
  status: IUserDocument['status'];
  company_id: string | null;
  email_verified: boolean;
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
  email_verified?: boolean;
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
    // Các tài khoản cũ được tạo trước khi bật tính năng xác nhận email mặc định coi là đã xác nhận
    email_verified: doc.email_verified !== false,
    created_at: doc.created_at,
    updated_at: doc.updated_at,
  };
}

function signAccessToken(userId: string, role: IUserDocument['role']): string {
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });
}

function createVerificationTokenPair(): { rawToken: string; hashedToken: string; expiresAt: Date } {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);
  return { rawToken, hashedToken, expiresAt };
}

function buildVerifyUrl(rawToken: string): string {
  const base = env.FRONTEND_URL.replace(/\/+$/, '');
  return `${base}/verify-email?token=${rawToken}`;
}

export async function registerUser(input: RegisterInput): Promise<{
  access_token: string | null;
  user: SafeUser;
  email_verification: EmailSendResult;
}> {
  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);
  const { rawToken, hashedToken, expiresAt } = createVerificationTokenPair();

  const created = await UserModel.create({
    email: input.email.toLowerCase(),
    password_hash: passwordHash,
    full_name: input.full_name,
    role: input.role,
    status: 'ACTIVE',
    company_id: null,
    email_verified: false,
    email_verification_token: hashedToken,
    email_verification_expires: expiresAt,
  });

  const email_verification = await sendVerificationEmail({
    to: created.email,
    fullName: created.full_name,
    verifyUrl: buildVerifyUrl(rawToken),
  });

  const user = toSafeUser(created);
  const access_token = env.REQUIRE_EMAIL_VERIFICATION ? null : signAccessToken(user._id, user.role);

  return { access_token, user, email_verification };
}

export async function verifyEmailToken(rawToken: string): Promise<SafeUser> {
  const hashedToken = crypto.createHash('sha256').update(rawToken.trim()).digest('hex');

  const userDoc = await UserModel.findOneAndUpdate(
    {
      email_verification_token: hashedToken,
      email_verification_expires: { $gt: new Date() },
      status: 'ACTIVE',
    },
    { $set: { email_verified: true, email_verification_token: null, email_verification_expires: null } },
    { new: true }
  );

  if (!userDoc) {
    const locked = await UserModel.exists({
      email_verification_token: hashedToken,
      email_verification_expires: { $gt: new Date() },
      status: { $ne: 'ACTIVE' },
    });
    if (locked) {
      throw new AppError('Tài khoản đã bị khóa bởi quản trị viên', 403, 'ACCOUNT_LOCKED');
    }
    throw new AppError(
      'Liên kết xác nhận email không hợp lệ hoặc đã hết hạn',
      400,
      'INVALID_VERIFICATION_TOKEN'
    );
  }

  return toSafeUser(userDoc);
}

export async function resendVerificationEmail(options: {
  userId?: string;
  email?: string;
}): Promise<{ email: string; email_verification: EmailSendResult }> {
  const normalizedEmail = options.email?.trim().toLowerCase();
  const query = normalizedEmail
    ? { email: normalizedEmail }
    : options.userId
      ? { _id: options.userId }
      : null;

  if (!query) {
    throw new AppError('Vui lòng cung cấp địa chỉ email cần xác nhận', 400, 'EMAIL_REQUIRED');
  }

  const userDoc = await UserModel.findOne(query);
  if (!userDoc) {
    if (normalizedEmail) {
      // Tránh dò sự tồn tại của email trên luồng công khai
      return {
        email: normalizedEmail,
        email_verification: { sent: true, mode: env.NODE_ENV === 'test' ? 'test' : 'smtp' },
      };
    }
    throw new AppError('Không tìm thấy tài khoản tương ứng', 404, 'USER_NOT_FOUND');
  }

  if (userDoc.status !== 'ACTIVE') {
    throw new AppError('Tài khoản đã bị khóa bởi quản trị viên', 403, 'ACCOUNT_LOCKED');
  }

  if (userDoc.email_verified !== false) {
    throw new AppError('Địa chỉ email này đã được xác nhận trước đó', 400, 'EMAIL_ALREADY_VERIFIED');
  }

  const { rawToken, hashedToken, expiresAt } = createVerificationTokenPair();
  const result = await UserModel.updateOne(
    { _id: userDoc._id, status: 'ACTIVE', email_verified: false },
    { $set: { email_verification_token: hashedToken, email_verification_expires: expiresAt } }
  );
  if (!result.matchedCount) {
    throw new AppError('Địa chỉ email đã được xác nhận hoặc tài khoản bị khóa', 400, 'EMAIL_ALREADY_VERIFIED');
  }

  const email_verification = await sendVerificationEmail({
    to: userDoc.email,
    fullName: userDoc.full_name,
    verifyUrl: buildVerifyUrl(rawToken),
  });

  return { email: userDoc.email, email_verification };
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

  if (env.REQUIRE_EMAIL_VERIFICATION && userDoc.email_verified === false) {
    throw new AppError(
      'Vui lòng xác nhận địa chỉ email trước khi đăng nhập',
      403,
      'EMAIL_NOT_VERIFIED'
    );
  }

  const user = toSafeUser(userDoc);
  const access_token = signAccessToken(user._id, user.role);

  return { access_token, user };
}

export async function getCurrentUser(userId: string): Promise<SafeUser> {
  const userDoc = await UserModel.findById(userId)
    .select('-password_hash -email_verification_token')
    .lean();
  if (!userDoc) {
    throw new AppError('Không tìm thấy tài khoản', 404, 'USER_NOT_FOUND');
  }

  return toSafeUser(userDoc);
}
