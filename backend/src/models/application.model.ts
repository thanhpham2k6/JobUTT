import { Document, Model, Schema, Types, model } from 'mongoose';
import { educationSchema, experienceSchema, IResume } from './resume.model';
import { JobSnapshot, jobSnapshotSchema } from './job.model';

export const APPLICATION_STATUSES = [
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'OFFER',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type ResumeSnapshot = Pick<IResume,
  'title' | 'summary' | 'skills' | 'experiences' | 'educations' | 'is_default'
>;

export function captureResume(resume: ResumeSnapshot): ResumeSnapshot {
  const { title, summary, skills, experiences, educations, is_default } = resume;
  return { title, summary, skills, experiences, educations, is_default };
}

export interface IApplicationStatusHistory {
  status: ApplicationStatus;
  changed_by: Types.ObjectId;
  note: string;
  changed_at: Date;
}

export interface IApplication {
  candidate_id: Types.ObjectId;
  job_id: Types.ObjectId;
  job_snapshot?: JobSnapshot;
  resume_id: Types.ObjectId;
  resume_snapshot?: ResumeSnapshot;
  resume_snapshot_source?: 'BEFORE_EDIT';
  company_id: Types.ObjectId;
  cover_letter: string;
  status: ApplicationStatus;
  status_history: IApplicationStatusHistory[];
  created_at: Date;
  updated_at: Date;
}

export interface IApplicationDocument extends IApplication, Document {}

const statusHistorySchema = new Schema<IApplicationStatusHistory>(
  {
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
    },
    changed_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      default: '',
    },
    changed_at: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false }
);

const resumeSnapshotSchema = new Schema<ResumeSnapshot>({
  title: { type: String, required: true },
  summary: String,
  skills: [String],
  experiences: [experienceSchema],
  educations: [educationSchema],
  is_default: Boolean,
}, { _id: false });

const applicationSchema = new Schema<IApplicationDocument>(
  {
    candidate_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    job_id: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    resume_id: {
      type: Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
    },
    job_snapshot: { type: jobSnapshotSchema, immutable: true },
    resume_snapshot: {
      type: resumeSnapshotSchema,
      immutable: true,
    },
    resume_snapshot_source: { type: String, enum: ['BEFORE_EDIT'], immutable: true },
    company_id: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    cover_letter: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
      default: 'APPLIED',
    },
    status_history: {
      type: [statusHistorySchema],
      required: true,
      default: [],
    },
  },
  {
    collection: 'applications',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const ApplicationModel: Model<IApplicationDocument> = model<IApplicationDocument>(
  'Application',
  applicationSchema
);
