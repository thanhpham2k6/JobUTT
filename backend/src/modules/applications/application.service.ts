import { FilterQuery, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { ApplicationModel, IApplicationDocument } from '../../models/application.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { ListApplicationsQuery } from './application.schema';

export async function listApplications(
  query: ListApplicationsQuery,
  requester: AuthUser
) {
  const filter: FilterQuery<IApplicationDocument> = {};

  if (query.job_id) filter.job_id = new Types.ObjectId(query.job_id);
  if (query.status) filter.status = query.status;

  if (requester.role === 'CANDIDATE') {
    filter.candidate_id = new Types.ObjectId(requester.id);
  } else if (requester.role === 'HR') {
    if (!requester.company_id) {
      throw new AppError(
        'Tài khoản HR chưa thuộc doanh nghiệp nào',
        403,
        'COMPANY_REQUIRED'
      );
    }
    filter.company_id = new Types.ObjectId(requester.company_id);
  } else if (requester.role === 'ADMIN' && query.company_id) {
    filter.company_id = new Types.ObjectId(query.company_id);
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    ApplicationModel.find(filter)
      .populate('candidate_id', 'email full_name role status')
      .populate('job_id', 'title work_mode location salary_range status company_snapshot')
      .populate('resume_id', 'title skills is_default')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    ApplicationModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function getApplicationById(applicationId: string, requester: AuthUser) {
  const application = await ApplicationModel.findById(applicationId)
    .populate('candidate_id', 'email full_name role status')
    .populate('job_id', 'title work_mode location salary_range status company_snapshot')
    .populate('resume_id', 'title summary skills experiences educations is_default')
    .lean();

  if (!application) {
    throw new AppError('Không tìm thấy đơn ứng tuyển', 404, 'APPLICATION_NOT_FOUND');
  }

  const candidateId =
    typeof application.candidate_id === 'object' && application.candidate_id !== null && '_id' in application.candidate_id
      ? application.candidate_id._id.toString()
      : String(application.candidate_id);

  if (requester.role === 'CANDIDATE') {
    if (candidateId !== requester.id) {
      throw new AppError(
        'Bạn không có quyền xem đơn ứng tuyển của ứng viên khác',
        403,
        'FORBIDDEN'
      );
    }
  } else if (requester.role === 'HR') {
    assertCompanyOwnership(requester, application.company_id);
  }

  return application;
}
