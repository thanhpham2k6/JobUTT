import { Document, Model, Schema, Types, model } from 'mongoose';

export interface IResumeExperience {
  company: string;
  position: string;
  from: Date;
  to: Date | null;
  description: string;
}

export interface IResumeEducation {
  school: string;
  major: string;
  from: Date;
  to: Date | null;
  gpa: number | null;
}

export interface IResume {
  candidate_id: Types.ObjectId;
  title: string;
  summary: string;
  search_normalized: string;
  skills: string[];
  experiences: IResumeExperience[];
  educations: IResumeEducation[];
  is_default: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface IResumeDocument extends IResume, Document {}

const experienceSchema = new Schema<IResumeExperience>(
  {
    company: {
      type: String,
      required: true,
    },
    position: {
      type: String,
      required: true,
    },
    from: {
      type: Date,
      required: true,
    },
    to: {
      type: Date,
      default: null,
    },
    description: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const educationSchema = new Schema<IResumeEducation>(
  {
    school: {
      type: String,
      required: true,
    },
    major: {
      type: String,
      required: true,
    },
    from: {
      type: Date,
      required: true,
    },
    to: {
      type: Date,
      default: null,
    },
    gpa: {
      type: Number,
      default: null,
    },
  },
  { _id: false }
);

const resumeSchema = new Schema<IResumeDocument>(
  {
    candidate_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    summary: {
      type: String,
      default: '',
    },
    search_normalized: {
      type: String,
      default: '',
    },
    skills: {
      type: [String],
      required: true,
      default: [],
    },
    experiences: {
      type: [experienceSchema],
      required: true,
      default: [],
    },
    educations: {
      type: [educationSchema],
      required: true,
      default: [],
    },
    is_default: {
      type: Boolean,
      default: false,
    },
  },
  {
    collection: 'resumes',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

export const ResumeModel: Model<IResumeDocument> = model<IResumeDocument>('Resume', resumeSchema);
