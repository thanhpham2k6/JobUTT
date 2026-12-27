import { Types } from 'mongoose';
import { JobModel } from '../../models/job.model';
import { SavedJobModel } from '../../models/saved-job.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { ListSavedJobsQuery, SaveJobInput } from './saved-job.schema';

export async function saveJob(input: SaveJobInput, requester: AuthUser) {
  const jobExists = await JobModel.exists({ _id: input.job_id, archived_at: null, status: { $ne: 'DRAFT' } });
  if (!jobExists) {
    throw new AppError('Không tìm thấy tin tuyển dụng để lưu', 404, 'JOB_NOT_FOUND');
  }

  const created = await SavedJobModel.create({
    candidate_id: new Types.ObjectId(requester.id),
    job_id: new Types.ObjectId(input.job_id),
  });

  return created;
}

export async function listSavedJobs(query: ListSavedJobsQuery, requester: AuthUser) {
  const filter = { candidate_id: new Types.ObjectId(requester.id) };
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    SavedJobModel.find(filter)
      .populate('job_id')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    SavedJobModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function unsaveJob(jobId: string, requester: AuthUser) {
  const deleted = await SavedJobModel.findOneAndDelete({
    candidate_id: new Types.ObjectId(requester.id),
    job_id: new Types.ObjectId(jobId),
  }).lean();

  if (!deleted) {
    throw new AppError('Tin tuyển dụng chưa nằm trong danh sách đã lưu', 404, 'SAVED_JOB_NOT_FOUND');
  }

  return { job_id: jobId };
}
