import { Document, Model, Schema, model } from 'mongoose';

export const COMPANY_VERIFIED_STATUSES = ['PENDING', 'VERIFIED', 'REJECTED'] as const;
export type CompanyVerifiedStatus = (typeof COMPANY_VERIFIED_STATUSES)[number];

export interface ICompany {
  tax_code: string;
  name: string;
  logo_url: string;
  size: string;
  address: string;
  city: string;
  description: string;
  verified_status: CompanyVerifiedStatus;
  created_at: Date;
  updated_at: Date;
}

export interface ICompanyDocument extends ICompany, Document {}

const companySchema = new Schema<ICompanyDocument>(
  {
    tax_code: {
      type: String,
      required: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    logo_url: {
      type: String,
      default: '',
    },
    size: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    city: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      default: '',
    },
    verified_status: {
      type: String,
      enum: COMPANY_VERIFIED_STATUSES,
      required: true,
      default: 'PENDING',
    },
  },
  {
    collection: 'companies',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const CompanyModel: Model<ICompanyDocument> = model<ICompanyDocument>(
  'Company',
  companySchema
);
