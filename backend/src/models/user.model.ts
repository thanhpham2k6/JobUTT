import { Document, Model, Schema, Types, model } from 'mongoose';

export const USER_ROLES = ['CANDIDATE', 'HR', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['ACTIVE', 'LOCKED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export interface IUser {
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
  company_id: Types.ObjectId | null;
  email_verified?: boolean;
  email_verification_token?: string | null;
  email_verification_expires?: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface IUserDocument extends IUser, Document {}

const userSchema = new Schema<IUserDocument>(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    password_hash: {
      type: String,
      required: true,
    },
    full_name: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      enum: USER_ROLES,
      required: true,
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      required: true,
      default: 'ACTIVE',
    },
    company_id: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      default: null,
    },
    email_verified: {
      type: Boolean,
      default: true,
    },
    email_verification_token: {
      type: String,
      default: null,
    },
    email_verification_expires: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'users',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const UserModel: Model<IUserDocument> = model<IUserDocument>('User', userSchema);
