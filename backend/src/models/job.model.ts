import { Document, Model, Schema, Types, UpdateQuery, model } from 'mongoose';
import { normalizeSkills, normalizeVietnamese } from '../utils/normalize';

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
  skills_normalized: string[];
  salary_range: ISalaryRange;
  location: IJobLocation;
  work_mode: JobWorkMode;
  hiring_quota: number;
  max_applications: number;
  applied_count: number;
  hired_count: number;
  deadline: Date;
  archived_at?: Date;
  status: JobStatus;
  created_by: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
}

export interface IJobDocument extends IJob, Document {}

export function buildJobSearchNormalized(params: {
  title?: string;
  description?: string;
  company_snapshot?: { name?: string };
  skills?: string[];
  location?: { city?: string };
}): string {
  return normalizeVietnamese(
    [
      params.title ?? '',
      params.description ?? '',
      params.company_snapshot?.name ?? '',
      ...(params.skills ?? []),
      params.location?.city ?? '',
    ]
      .filter(Boolean)
      .join(' ')
  );
}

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

export type JobSnapshot = Pick<IJob,
  'title' | 'description' | 'skills' | 'location' | 'work_mode' | 'salary_range' | 'company_snapshot' | 'deadline'
>;

export function captureJob(job: JobSnapshot): JobSnapshot {
  const { title, description, skills, location, work_mode, salary_range, company_snapshot, deadline } = job;
  return { title, description, skills, location, work_mode, salary_range, company_snapshot, deadline };
}

export const jobSnapshotSchema = new Schema<JobSnapshot>({
  title: { type: String, required: true },
  description: String,
  skills: [String],
  location: jobLocationSchema,
  work_mode: { type: String, enum: JOB_WORK_MODES },
  salary_range: salaryRangeSchema,
  company_snapshot: companySnapshotSchema,
  deadline: Date,
}, { _id: false });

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
    skills_normalized: {
      type: [String],
      required: false,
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
    archived_at: Date,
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

// Mongoose Hook 1: Tự chuẩn hóa skills[], sinh skills_normalized và search_normalized trước khi lưu
jobSchema.pre('save', function (next) {
  if (Array.isArray(this.skills)) {
    this.skills = normalizeSkills(this.skills);
    this.skills_normalized = this.skills.map((s) => s.toLowerCase());
  }
  this.search_normalized = buildJobSearchNormalized(this);
  next();
});

// Mongoose Hook 2: Tự chuẩn hóa skills[], skills_normalized và search_normalized khi dùng findOneAndUpdate
jobSchema.pre('findOneAndUpdate', async function (next) {
  const update = this.getUpdate() as UpdateQuery<IJobDocument> | null;
  if (!update || Array.isArray(update)) {
    next();
    return;
  }

  const setObj = (update.$set ?? {}) as Record<string, unknown>;
  const rawSkills = setObj.skills ?? update.skills;
  if (Array.isArray(rawSkills)) {
    const cleaned = normalizeSkills(rawSkills as string[]);
    const cleanedNorm = cleaned.map((s) => s.toLowerCase());
    if (update.$set && 'skills' in update.$set) {
      setObj.skills = cleaned;
      setObj.skills_normalized = cleanedNorm;
    } else {
      update.skills = cleaned;
      setObj.skills_normalized = cleanedNorm;
      update.$set = setObj;
    }
  }

  const relevantKeys = [
    'title',
    'description',
    'skills',
    'location',
    'location.city',
    'company_snapshot',
    'company_snapshot.name',
  ];
  const touchesSearchFields = relevantKeys.some(
    (k) => k in update || k in setObj
  );

  if (touchesSearchFields) {
    const existing = await this.model.findOne(this.getQuery()).session(this.getOptions().session ?? null).lean<IJob | null>();
    if (existing) {
      const nextTitle = (setObj.title ?? update.title ?? existing.title) as string;
      const nextDescription = (setObj.description ??
        update.description ??
        existing.description) as string;
      const nextSkills = (setObj.skills ?? update.skills ?? existing.skills) as string[];
      const nextLocation = (setObj.location ?? update.location ?? existing.location) as {
        city?: string;
      };
      const nextCity =
        (setObj['location.city'] as string | undefined) ??
        (update['location.city'] as string | undefined) ??
        nextLocation?.city;
      const nextSnapshot = (setObj.company_snapshot ??
        update.company_snapshot ??
        existing.company_snapshot) as { name?: string };
      const nextCompanyName =
        (setObj['company_snapshot.name'] as string | undefined) ??
        (update['company_snapshot.name'] as string | undefined) ??
        nextSnapshot?.name;

      update.$set = {
        ...setObj,
        search_normalized: buildJobSearchNormalized({
          title: nextTitle,
          description: nextDescription,
          company_snapshot: { name: nextCompanyName },
          skills: nextSkills,
          location: { city: nextCity },
        }),
      };
      this.setUpdate(update);
    }
  }

  next();
});

export const JobModel: Model<IJobDocument> = model<IJobDocument>('Job', jobSchema);
