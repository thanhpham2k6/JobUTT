import { Document, Model, Schema, Types, model } from 'mongoose';

export interface ISavedJob {
  candidate_id: Types.ObjectId;
  job_id: Types.ObjectId;
  created_at: Date;
}

export interface ISavedJobDocument extends ISavedJob, Document {}

const savedJobSchema = new Schema<ISavedJobDocument>(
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
  },
  {
    collection: 'saved_jobs',
    timestamps: { createdAt: 'created_at', updatedAt: false },
  }
);

export const SavedJobModel: Model<ISavedJobDocument> = model<ISavedJobDocument>(
  'SavedJob',
  savedJobSchema
);
