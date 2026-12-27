import { Document, Model, Schema, Types, model } from 'mongoose';

export const INTERVIEW_MODES = ['ONLINE', 'OFFLINE'] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const INTERVIEW_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

export const INTERVIEW_RESULTS = ['PENDING', 'PASS', 'FAIL'] as const;
export type InterviewResult = (typeof INTERVIEW_RESULTS)[number];

export interface IInterview {
  application_id: Types.ObjectId;
  job_id: Types.ObjectId;
  company_id: Types.ObjectId;
  interviewer_id: Types.ObjectId;
  candidate_id: Types.ObjectId;
  interview_date: Date;
  time_slot: string;
  slot_minutes?: number[];
  legacy_slot?: { interview_date: Date; time_slot: string };
  mode: InterviewMode;
  location_or_link: string;
  result: InterviewResult;
  notes: string;
  status: InterviewStatus;
  created_at: Date;
  updated_at: Date;
}

export interface IInterviewDocument extends IInterview, Document {}

const interviewSchema = new Schema<IInterviewDocument>(
  {
    application_id: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
    },
    job_id: {
      type: Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
    },
    company_id: {
      type: Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    interviewer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    candidate_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    interview_date: {
      type: Date,
      required: true,
    },
    time_slot: {
      type: String,
      required: true,
      trim: true,
    },
    slot_minutes: {
      type: [Number],
      default: undefined,
      select: false,
    },
    legacy_slot: {
      type: new Schema({ interview_date: Date, time_slot: String }, { _id: false }),
      select: false,
    },
    mode: {
      type: String,
      enum: INTERVIEW_MODES,
      required: true,
    },
    location_or_link: {
      type: String,
      default: '',
    },
    result: {
      type: String,
      enum: INTERVIEW_RESULTS,
      default: 'PENDING',
    },
    notes: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: INTERVIEW_STATUSES,
      required: true,
      default: 'SCHEDULED',
    },
  },
  {
    collection: 'interviews',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const InterviewModel: Model<IInterviewDocument> = model<IInterviewDocument>(
  'Interview',
  interviewSchema
);
