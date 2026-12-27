import { ClientSession, Document, Model, Schema, Types, UpdateQuery, model } from 'mongoose';

import { JobModel, buildJobSearchNormalized } from './job.model';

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

async function syncCompanySnapshotToJobs(company: {
  _id: Types.ObjectId;
  name: string;
  logo_url?: string;
  city?: string;
}, session?: ClientSession | null): Promise<void> {
  const snapshot = {
    company_id: company._id,
    name: company.name,
    logo_url: company.logo_url ?? '',
    city: company.city ?? '',
  };
  // updateMany không chạy hook save của Job. Cập nhật cả chỉ mục tìm kiếm theo lô.
  const query = JobModel.find({ 'company_snapshot.company_id': company._id })
    .select('title description skills location')
    .session(session ?? null).lean();
  await query.cursor().eachAsync(async (jobs) => {
    await JobModel.bulkWrite(jobs.map((job) => ({
      updateOne: {
        filter: { _id: job._id },
        update: { $set: {
          company_snapshot: snapshot,
          search_normalized: buildJobSearchNormalized({ ...job, company_snapshot: snapshot }),
        } },
      },
    })), { session: session ?? undefined });
  }, { batchSize: 250 });
}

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

// Đánh dấu nếu bản ghi doanh nghiệp cũ thay đổi các trường thuộc company_snapshot
companySchema.pre('save', function (next) {
  this.$locals.shouldSyncSnapshot =
    !this.isNew &&
    (this.isModified('name') || this.isModified('logo_url') || this.isModified('city'));
  next();
});

// Đồng bộ company_snapshot sang toàn bộ jobs khi cập nhật bằng .save()
companySchema.post('save', async function (doc) {
  if (doc.$locals?.shouldSyncSnapshot) {
    await syncCompanySnapshotToJobs({
      _id: doc._id as Types.ObjectId,
      name: doc.name,
      logo_url: doc.logo_url,
      city: doc.city,
    }, doc.$session());
  }
});

// Đồng bộ company_snapshot sang toàn bộ jobs khi cập nhật bằng findByIdAndUpdate / findOneAndUpdate
companySchema.post('findOneAndUpdate', async function (doc) {
  const update = this.getUpdate() as UpdateQuery<ICompanyDocument> | null;
  if (!update || Array.isArray(update)) return;

  const setObj = (update.$set ?? {}) as Record<string, unknown>;
  const snapshotKeys = ['name', 'logo_url', 'city'];
  const touchesSnapshot = snapshotKeys.some((k) => k in update || k in setObj);
  if (!touchesSnapshot) return;

  const latest =
    doc && (this.getOptions().new === true || this.getOptions().returnDocument === 'after')
      ? (doc as ICompany & { _id: Types.ObjectId })
      : await this.model
          .findOne(this.getQuery())
          .session(this.getOptions().session ?? null)
          .lean<ICompany & { _id: Types.ObjectId } | null>();

  if (!latest) return;

  await syncCompanySnapshotToJobs({
    _id: latest._id,
    name: latest.name,
    logo_url: latest.logo_url,
    city: latest.city,
  }, this.getOptions().session);
});

export const CompanyModel: Model<ICompanyDocument> = model<ICompanyDocument>(
  'Company',
  companySchema
);
