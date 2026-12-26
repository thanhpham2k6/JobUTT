import { FilterQuery, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { ApplicationModel } from '../../models/application.model';
import { IInterviewDocument, InterviewModel } from '../../models/interview.model';
import { UserModel } from '../../models/user.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { runInTransaction } from '../../utils/transaction';
import {
  CreateInterviewInput,
  ListInterviewsQuery,
  UpdateInterviewStatusInput,
} from './interview.schema';

interface MongoDupError {
  code?: number;
  message?: string;
  keyPattern?: Record<string, unknown>;
}

const NON_SCHEDULABLE_APP_STATUSES = ['HIRED', 'REJECTED', 'WITHDRAWN'] as const;
const APP_STATUS_LABELS: Record<string, string> = {
  HIRED: 'Trúng tuyển',
  REJECTED: 'Từ chối',
  WITHDRAWN: 'Đã rút hồ sơ',
};

/**
 * ACID Transaction — Luồng 2: Đặt lịch phỏng vấn chống trùng ca
 *  1. Kiểm tra đơn ứng tuyển tồn tại, thuộc đúng company_id của HR & trạng thái hợp lệ.
 *  2. Cập nhật applications.status = "INTERVIEW" và $push vào status_history[].
 *  3. Tạo bản ghi interviews (status = "SCHEDULED") — 2 Partial Unique Index tự chặn trùng ca HR & ứng viên.
 *  4. Nếu gặp E11000 -> rollback sạch cả việc đổi trạng thái đơn ứng tuyển, trả 409 Conflict chi tiết.
 */
export async function scheduleInterview(
  input: CreateInterviewInput,
  requester: AuthUser
) {
  return runInTransaction(async (session) => {
    const application = await ApplicationModel.findById(input.application_id).session(session);
    if (!application) {
      throw new AppError('Không tìm thấy đơn ứng tuyển', 404, 'APPLICATION_NOT_FOUND');
    }

    assertCompanyOwnership(requester, application.company_id);

    if (
      NON_SCHEDULABLE_APP_STATUSES.includes(
        application.status as (typeof NON_SCHEDULABLE_APP_STATUSES)[number]
      )
    ) {
      throw new AppError(
        `Không thể đặt lịch phỏng vấn cho đơn đang ở trạng thái ${APP_STATUS_LABELS[application.status] ?? application.status}`,
        400,
        'INVALID_APPLICATION_STATUS'
      );
    }

    const interviewerObjectId = new Types.ObjectId(input.interviewer_id ?? requester.id);
    if (input.interviewer_id && input.interviewer_id !== requester.id) {
      const interviewer = await UserModel.findById(interviewerObjectId)
        .select('role company_id status')
        .session(session)
        .lean();
      if (!interviewer || interviewer.status !== 'ACTIVE') {
        throw new AppError('Người phỏng vấn không tồn tại hoặc đang bị khóa', 404, 'INTERVIEWER_NOT_FOUND');
      }
      if (
        interviewer.role === 'HR' &&
        interviewer.company_id?.toString() !== application.company_id.toString()
      ) {
        throw new AppError(
          'Người phỏng vấn không thuộc cùng doanh nghiệp với tin tuyển dụng',
          403,
          'COMPANY_FORBIDDEN'
        );
      }
    }

    const modeLabel = input.mode === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp';
    const lastHistoryIdx = application.status_history.length - 1;
    const isAlreadyInInterview =
      application.status === 'INTERVIEW' &&
      lastHistoryIdx >= 0 &&
      application.status_history[lastHistoryIdx].status === 'INTERVIEW';

    let updatedApplication;
    if (isAlreadyInInterview) {
      // Cập nhật tại chỗ mốc cuối để không sinh lặp "Phỏng vấn -> Phỏng vấn" khi đặt lại ca
      application.status_history[lastHistoryIdx].changed_by = new Types.ObjectId(requester.id);
      application.status_history[lastHistoryIdx].note =
        `Cập nhật lịch phỏng vấn (${input.time_slot}, ${modeLabel})`;
      application.status_history[lastHistoryIdx].changed_at = new Date();
      application.markModified('status_history');
      updatedApplication = await application.save({ session });
    } else {
      updatedApplication = await ApplicationModel.findByIdAndUpdate(
        application._id,
        {
          $set: { status: 'INTERVIEW' },
          $push: {
            status_history: {
              status: 'INTERVIEW',
              changed_by: new Types.ObjectId(requester.id),
              note: `Đặt lịch phỏng vấn (${input.time_slot}, ${modeLabel})`,
              changed_at: new Date(),
            },
          },
        },
        { new: true, session }
      );
    }

    try {
      const [createdInterview] = await InterviewModel.create(
        [
          {
            application_id: application._id,
            job_id: application.job_id,
            company_id: application.company_id,
            interviewer_id: interviewerObjectId,
            candidate_id: application.candidate_id,
            interview_date: input.interview_date,
            time_slot: input.time_slot,
            mode: input.mode,
            location_or_link: input.location_or_link,
            result: 'PENDING',
            notes: input.notes,
            status: 'SCHEDULED',
          },
        ],
        { session }
      );

      return {
        interview: createdInterview,
        application: updatedApplication,
      };
    } catch (err) {
      const dupErr = err as MongoDupError;
      if (dupErr && dupErr.code === 11000) {
        const msg = dupErr.message ?? '';
        const isInterviewerConflict =
          msg.includes('puq_interviews_interviewer_slot') ||
          Boolean(dupErr.keyPattern && 'interviewer_id' in dupErr.keyPattern);
        const isCandidateConflict =
          msg.includes('puq_interviews_candidate_slot') ||
          Boolean(dupErr.keyPattern && 'candidate_id' in dupErr.keyPattern);

        if (isInterviewerConflict) {
          throw new AppError(
            'Trùng khung giờ phỏng vấn: người phỏng vấn đã có lịch hẹn khác vào ca này',
            409,
            'INTERVIEWER_SLOT_CONFLICT',
            { index: 'puq_interviews_interviewer_slot' }
          );
        }
        if (isCandidateConflict) {
          throw new AppError(
            'Trùng khung giờ phỏng vấn: ứng viên đã có lịch hẹn khác vào ca này',
            409,
            'CANDIDATE_SLOT_CONFLICT',
            { index: 'puq_interviews_candidate_slot' }
          );
        }
        throw new AppError(
          'Trùng khung giờ phỏng vấn đã có lịch hẹn trước đó',
          409,
          'INTERVIEW_SLOT_CONFLICT'
        );
      }
      throw err;
    }
  });
}

export async function listInterviews(query: ListInterviewsQuery, requester: AuthUser) {
  const filter: FilterQuery<IInterviewDocument> = {};

  if (query.job_id) filter.job_id = new Types.ObjectId(query.job_id);
  if (query.application_id) {
    filter.application_id = new Types.ObjectId(query.application_id);
  }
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
    InterviewModel.find(filter)
      .populate('candidate_id', 'email full_name role')
      .populate('interviewer_id', 'email full_name role')
      .populate('job_id', 'title work_mode location company_snapshot')
      .populate('application_id', 'status')
      .sort({ interview_date: 1, time_slot: 1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    InterviewModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function updateInterviewStatus(
  interviewId: string,
  input: UpdateInterviewStatusInput,
  requester: AuthUser
) {
  const interview = await InterviewModel.findById(interviewId);
  if (!interview) {
    throw new AppError('Không tìm thấy lịch phỏng vấn', 404, 'INTERVIEW_NOT_FOUND');
  }

  assertCompanyOwnership(requester, interview.company_id);

  interview.status = input.status;
  if (input.result !== undefined) interview.result = input.result;
  if (input.notes !== undefined) interview.notes = input.notes;

  await interview.save();
  return interview;
}
