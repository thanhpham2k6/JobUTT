import { Document, Model, Schema, Types, UpdateQuery, model } from 'mongoose';
import { normalizeSkills, normalizeVietnamese } from '../utils/normalize';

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
  archived_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface IResumeDocument extends IResume, Document {}

export function buildResumeSearchNormalized(params: {
  title?: string;
  summary?: string;
  skills?: string[];
  experiences?: Array<{ company?: string; position?: string }>;
  educations?: Array<{ school?: string; major?: string }>;
}): string {
  const parts = [
    params.title ?? '',
    params.summary ?? '',
    ...(params.skills ?? []),
    ...(params.experiences ?? []).flatMap((e) => [e.company ?? '', e.position ?? '']),
    ...(params.educations ?? []).flatMap((e) => [e.school ?? '', e.major ?? '']),
  ];
  return normalizeVietnamese(parts.filter(Boolean).join(' '));
}

export const experienceSchema = new Schema<IResumeExperience>(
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

export const educationSchema = new Schema<IResumeEducation>(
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
    archived_at: Date,
  },
  {
    collection: 'resumes',
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
  }
);

// Mongoose Hook 1: Tự chuẩn hóa skills[] và sinh search_normalized trước khi lưu (.save / .create)
resumeSchema.pre('save', function (next) {
  if (Array.isArray(this.skills)) {
    this.skills = normalizeSkills(this.skills);
  }
  this.search_normalized = buildResumeSearchNormalized(this);
  next();
});

// Mongoose Hook 2: Tự chuẩn hóa skills[] và cập nhật search_normalized khi dùng findOneAndUpdate
resumeSchema.pre('findOneAndUpdate', async function (next) {
  const update = this.getUpdate() as UpdateQuery<IResumeDocument> | null;
  if (!update || Array.isArray(update)) {
    next();
    return;
  }

  const setObj = (update.$set ?? {}) as Record<string, unknown>;
  const rawSkills = setObj.skills ?? update.skills;
  if (Array.isArray(rawSkills)) {
    const cleaned = normalizeSkills(rawSkills as string[]);
    if (update.$set && 'skills' in update.$set) {
      setObj.skills = cleaned;
    } else {
      update.skills = cleaned;
    }
  }

  const relevantKeys = ['title', 'summary', 'skills', 'experiences', 'educations'];
  const touchesSearchFields = relevantKeys.some((k) => k in update || k in setObj);

  if (touchesSearchFields) {
    const existing = await this.model
      .findOne(this.getQuery())
      .session(this.getOptions().session ?? null)
      .lean<IResume | null>();
    if (existing) {
      update.$set = {
        ...setObj,
        search_normalized: buildResumeSearchNormalized({
          title: (setObj.title ?? update.title ?? existing.title) as string,
          summary: (setObj.summary ?? update.summary ?? existing.summary) as string,
          skills: (setObj.skills ?? update.skills ?? existing.skills) as string[],
          experiences: (setObj.experiences ??
            update.experiences ??
            existing.experiences) as IResumeExperience[],
          educations: (setObj.educations ??
            update.educations ??
            existing.educations) as IResumeEducation[],
        }),
      };
      this.setUpdate(update);
    }
  }

  next();
});

export const ResumeModel: Model<IResumeDocument> = model<IResumeDocument>('Resume', resumeSchema);
