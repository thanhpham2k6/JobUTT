import { FilterQuery, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { ApplicationModel, IApplicationDocument } from '../../models/application.model';
import { JobModel } from '../../models/job.model';
import { ResumeModel } from '../../models/resume.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { runInTransaction } from '../../utils/transaction';
import {
  ApplyJobInput,
  HireApplicationInput,
  ListApplicationsQuery,
} from './application.schema';

interface MongoDupError {
  code?: number;
}

const JOB_STATUS_LABELS: Record<string, string> = {
  OPEN: 'Đang tuyển',
  DRAFT: 'Bản nháp',
  CLOSED: 'Đã đóng',
  EXPIRED: 'Hết hạn',
};

const APP_STATUS_LABELS: Record<string, string> = {
  REJECTED: 'Từ chối',
  WITHDRAWN: 'Đã rút hồ sơ',
};

/**
 * ACID Transaction — Luồng 1: Nộp đơn ứng tuyển (Apply Job)
 *  1. Kiểm tra CV thuộc chính ứng viên (403/404) & tin tuyển dụng đang OPEN, còn hạn deadline.
 *  2. Tăng nguyên tử applied_count trên jobs với điều kiện applied_count < max_applications.
 *  3. Chèn bản ghi applications (khởi tạo status_history đầu tiên) — Compound Unique chặn nộp trùng.
 *  4. Lỗi bất kỳ bước nào (vượt max_applications hoặc E11000) -> Rollback toàn bộ.
 */
export async function applyToJob(input: ApplyJobInput, requester: AuthUser) {
  return runInTransaction(async (session) => {
    const candidateObjectId = new Types.ObjectId(requester.id);

    const resume = await ResumeModel.findById(input.resume_id).session(session).lean();
    if (!resume) {
      throw new AppError('Không tìm thấy hồ sơ CV', 404, 'RESUME_NOT_FOUND');
    }
    if (resume.candidate_id.toString() !== requester.id) {
      throw new AppError(
        'Bạn chỉ có thể nộp hồ sơ bằng CV của chính mình',
        403,
        'RESUME_FORBIDDEN'
      );
    }

    const job = await JobModel.findById(input.job_id).session(session).lean();
    if (!job) {
      throw new AppError('Không tìm thấy tin tuyển dụng', 404, 'JOB_NOT_FOUND');
    }
    if (job.status !== 'OPEN') {
      throw new AppError(
        `Tin tuyển dụng hiện ở trạng thái ${JOB_STATUS_LABELS[job.status] ?? job.status}, không tiếp nhận hồ sơ`,
        400,
        'JOB_NOT_OPEN'
      );
    }
    if (job.deadline && new Date(job.deadline).getTime() < Date.now()) {
      throw new AppError(
        'Tin tuyển dụng đã quá hạn nộp hồ sơ',
        400,
        'JOB_EXPIRED'
      );
    }

    const updatedJob = await JobModel.findOneAndUpdate(
      {
        _id: job._id,
        status: 'OPEN',
        $expr: { $lt: ['$applied_count', '$max_applications'] },
      },
      { $inc: { applied_count: 1 } },
      { new: true, session }
    );

    if (!updatedJob) {
      throw new AppError(
        'Tin tuyển dụng đã nhận đủ số lượng hồ sơ tối đa',
        409,
        'MAX_APPLICATIONS_REACHED'
      );
    }

    try {
      const [application] = await ApplicationModel.create(
        [
          {
            candidate_id: candidateObjectId,
            job_id: job._id,
            resume_id: resume._id,
            company_id: job.company_snapshot.company_id,
            cover_letter: input.cover_letter,
            status: 'APPLIED',
            status_history: [
              {
                status: 'APPLIED',
                changed_by: candidateObjectId,
                note: 'Ứng viên nộp hồ sơ',
                changed_at: new Date(),
              },
            ],
          },
        ],
        { session }
      );

      return {
        application,
        job_applied_count: updatedJob.applied_count,
        job_max_applications: updatedJob.max_applications,
      };
    } catch (err) {
      const dupErr = err as MongoDupError;
      if (dupErr && dupErr.code === 11000) {
        throw new AppError(
          'Bạn đã nộp đơn ứng tuyển vào tin tuyển dụng này trước đó',
          409,
          'DUPLICATE_APPLICATION'
        );
      }
      throw err;
    }
  });
}

/**
 * ACID Transaction — Luồng 3: Chốt trúng tuyển HIRED & tự đóng tin khi đủ hiring_quota
 *  1. Kiểm tra đơn tồn tại, thuộc đúng company_id của HR, chưa REJECTED/WITHDRAWN/HIRED.
 *  2. Cập nhật applications.status = "HIRED" và $push vết kiểm toán vào status_history[].
 *  3. Tăng nguyên tử hired_count trên jobs với điều kiện hired_count < hiring_quota.
 *  4. Nếu sau khi tăng hired_count === hiring_quota -> tự động chuyển jobs.status = "CLOSED".
 *  5. Nếu đã đủ chỉ tiêu -> Rollback toàn bộ (giữ nguyên trạng thái đơn cũ), trả 409 Conflict.
 */
export async function hireApplication(
  applicationId: string,
  input: HireApplicationInput,
  requester: AuthUser
) {
  return runInTransaction(async (session) => {
    const application = await ApplicationModel.findById(applicationId).session(session);
    if (!application) {
      throw new AppError('Không tìm thấy đơn ứng tuyển', 404, 'APPLICATION_NOT_FOUND');
    }

    assertCompanyOwnership(requester, application.company_id);

    if (application.status === 'HIRED') {
      throw new AppError(
        'Đơn ứng tuyển này đã được xác nhận trúng tuyển trước đó',
        409,
        'ALREADY_HIRED'
      );
    }

    if (application.status === 'REJECTED' || application.status === 'WITHDRAWN') {
      throw new AppError(
        `Không thể xác nhận trúng tuyển cho đơn đang ở trạng thái ${APP_STATUS_LABELS[application.status] ?? application.status}`,
        400,
        'INVALID_APPLICATION_STATUS'
      );
    }

    const updatedApplication = await ApplicationModel.findByIdAndUpdate(
      application._id,
      {
        $set: { status: 'HIRED' },
        $push: {
          status_history: {
            status: 'HIRED',
            changed_by: new Types.ObjectId(requester.id),
            note: input.note?.trim() || 'Xác nhận ứng viên trúng tuyển',
            changed_at: new Date(),
          },
        },
      },
      { new: true, session }
    );

    const incrementedJob = await JobModel.findOneAndUpdate(
      {
        _id: application.job_id,
        $expr: { $lt: ['$hired_count', '$hiring_quota'] },
      },
      { $inc: { hired_count: 1 } },
      { new: true, session }
    );

    if (!incrementedJob) {
      throw new AppError(
        'Tin tuyển dụng đã tuyển đủ chỉ tiêu',
        409,
        'HIRING_QUOTA_REACHED'
      );
    }

    let finalJob = incrementedJob;
    let autoClosed = false;

    if (
      incrementedJob.hired_count >= incrementedJob.hiring_quota &&
      incrementedJob.status !== 'CLOSED'
    ) {
      const closedJob = await JobModel.findByIdAndUpdate(
        incrementedJob._id,
        { $set: { status: 'CLOSED' } },
        { new: true, session }
      );
      if (closedJob) {
        finalJob = closedJob;
        autoClosed = true;
      }
    }

    return {
      application: updatedApplication,
      job: {
        _id: finalJob._id,
        title: finalJob.title,
        hired_count: finalJob.hired_count,
        hiring_quota: finalJob.hiring_quota,
        status: finalJob.status,
      },
      auto_closed: autoClosed,
    };
  });
}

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
    typeof application.candidate_id === 'object' &&
    application.candidate_id !== null &&
    '_id' in application.candidate_id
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
