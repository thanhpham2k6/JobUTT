import { Document, Model, Schema, Types, model } from 'mongoose';

export const JOB_WORK_MODES = ['ONSITE', 'HYBRID', 'REMOTE'] as const;
export type JobWorkMode = (typeof JOB_WORK_MODES)[number];

export const JOB_STATUSES = ['DRAFT', 'OPEN', 'CLOSED', 'EXPIRED'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export interface ICompanySnapshot {
  company_id: Types.ObjectId;
  name: string;
  logo_url: string;
  city: string;
}

export interface ISalaryRange {
  min: number;
  max: number;
  currency: string;
}

export interface IJobLocation {
  city: string;
  address: string;
}

export interface IJob {
  title: string;
  description: string;
  search_normalized: string;
  company_snapshot: ICompanySnapshot;
  skills: string[];
  salary_range: ISalaryRange;
  location: IJobLocation;
  work_mode: JobWorkMode;
  hiring_quota: number;
  max_applications: number;
  applied_count: number;
  hired_count: number;
  deadline: Date;
  status: JobStatus;
  created_by: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
}

export interface IJobDocument extends IJob, Document {}

const companySnapshotSchema = new Schema<ICompanySnapshot>(
  {
    company_id: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    logo_url: {
      type: String,
      default: '',
    },
    city: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const salaryRangeSchema = new Schema<ISalaryRange>(
  {
    min: {
      type: Number,
      required: true,
      min: 0,
    },
    max: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      required: true,
      default: 'VND',
    },
  },
  { _id: false }
);

const jobLocationSchema = new Schema<IJobLocation>(
  {
    city: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const jobSchema = new Schema<IJobDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    search_normalized: {
      type: String,
      default: '',
    },
    company_snapshot: {
      type: companySnapshotSchema,
      required: true,
    },
    skills: {
      type: [String],
      required: true,
      default: [],
    },
    salary_range: {
      type: salaryRangeSchema,
      required: true,
    },
    location: {
      type: jobLocationSchema,
      required: true,
    },
    work_mode: {
      type: String,
      enum: JOB_WORK_MODES,
      required: true,
    },
    hiring_quota: {
      type: Number,
      required: true,
      min: 1,
    },
    max_applications: {
      type: Number,
      required: true,
      min: 1,
    },
    applied_count: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    hired_count: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    deadline: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: JOB_STATUSES,
      required: true,
      default: 'DRAFT',
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    collection: 'jobs',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const JobModel: Model<IJobDocument> = model<IJobDocument>('Job', jobSchema);
