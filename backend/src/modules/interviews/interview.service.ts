import { FilterQuery, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { ApplicationModel } from '../../models/application.model';
import { CompanyModel } from '../../models/company.model';
import { IInterviewDocument, InterviewModel } from '../../models/interview.model';
import { JobModel } from '../../models/job.model';
import { UserModel } from '../../models/user.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { runInTransaction } from '../../utils/transaction';
import { transitionApplication } from '../applications/workflow';
import { slotMinutes } from './slot';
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

    const day = input.interview_date.toISOString().slice(0, 10);
    const start = Date.parse(day + 'T' + input.time_slot.slice(0, 5) + ':00+07:00');
    if (!Number.isFinite(start) || start <= Date.now()) {
      throw new AppError('Vui lòng chọn ca trong tương lai', 400, 'INVALID_INTERVIEW_DATE');
    }
    // Điểm ghi chung trên jobs (không đổi updated_at hiển thị) để tạo WriteConflict thực sự
    // với deleteJob và verifyCompany('REJECTED') khi chạy đồng thời.
    const activeJob = await JobModel.findOneAndUpdate(
      {
        _id: application.job_id,
        'company_snapshot.company_id': application.company_id,
        archived_at: null,
      },
      { $inc: { __v: 1 } },
      { session, new: true, timestamps: false }
    )
      .select('_id')
      .lean();
    if (!activeJob) throw new AppError('Tin tuyển dụng đã bị gỡ', 404, 'JOB_NOT_FOUND');
    const verifiedCompany = await CompanyModel.findOne({
      _id: application.company_id,
      verified_status: 'VERIFIED',
    })
      .select('_id')
      .session(session)
      .lean();
    if (!verifiedCompany) {
      throw new AppError('Doanh nghiệp chưa được duyệt hoặc đã bị từ chối', 403, 'COMPANY_NOT_VERIFIED');
    }
    const interviewerObjectId = new Types.ObjectId(input.interviewer_id ?? requester.id);
    const interviewer = await UserModel.findById(interviewerObjectId)
      .select('role company_id status')
      .session(session)
      .lean();
    if (!interviewer || interviewer.status !== 'ACTIVE') {
      throw new AppError('Người phỏng vấn không tồn tại hoặc đang bị khóa', 404, 'INTERVIEWER_NOT_FOUND');
    }
    if (
      interviewer.role !== 'HR' ||
      interviewer.company_id?.toString() !== application.company_id.toString()
    ) {
      throw new AppError(
        'Người phỏng vấn phải là HR thuộc cùng doanh nghiệp với tin tuyển dụng',
        403,
        'COMPANY_FORBIDDEN'
      );
    }

    const modeLabel = input.mode === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp';
    const duplicate = await InterviewModel.exists({
      application_id: application._id, status: 'SCHEDULED',
      interviewer_id: interviewerObjectId,
      interview_date: input.interview_date, time_slot: input.time_slot,
    }).session(session);
    if (duplicate) {
      throw new AppError('Đơn ứng tuyển đã có lịch ở ca này', 409, 'INTERVIEWER_SLOT_CONFLICT');
    }
    const action = application.status === 'INTERVIEW' ? 'Cập nhật' : 'Đặt';
    const updatedApplication = await transitionApplication(
      application, 'INTERVIEW', requester,
      `${action} lịch phỏng vấn (${day}, ${input.time_slot}, ${modeLabel})`, session
    );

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
            slot_minutes: slotMinutes(input.time_slot),
            mode: input.mode,
            location_or_link: input.location_or_link,
            result: 'PENDING',
            notes: input.notes,
            status: 'SCHEDULED',
          },
        ],
        { session }
      );

      const { slot_minutes, ...interview } = createdInterview.toObject();
      return {
        interview,
        application: updatedApplication,
      };
    } catch (err) {
      const dupErr = err as MongoDupError;
      if (dupErr && dupErr.code === 11000) {
        const msg = dupErr.message ?? '';
        const isInterviewerConflict =
          msg.includes('puq_interviews_interviewer_') ||
          Boolean(dupErr.keyPattern && 'interviewer_id' in dupErr.keyPattern);
        const isCandidateConflict =
          msg.includes('puq_interviews_candidate_') ||
          Boolean(dupErr.keyPattern && 'candidate_id' in dupErr.keyPattern);

        if (isInterviewerConflict) {
          throw new AppError(
            'Trùng khung giờ phỏng vấn: người phỏng vấn đã có lịch hẹn khác vào ca này',
            409,
            'INTERVIEWER_SLOT_CONFLICT',
            { index: msg.includes('interviewer_minutes') ? 'puq_interviews_interviewer_minutes' : 'puq_interviews_interviewer_slot' }
          );
        }
        if (isCandidateConflict) {
          throw new AppError(
            'Trùng khung giờ phỏng vấn: ứng viên đã có lịch hẹn khác vào ca này',
            409,
            'CANDIDATE_SLOT_CONFLICT',
            { index: msg.includes('candidate_minutes') ? 'puq_interviews_candidate_minutes' : 'puq_interviews_candidate_slot' }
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
      .sort({ interview_date: 1, time_slot: 1, _id: 1 })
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
  return runInTransaction(async (session) => {
    const interview = await InterviewModel.findById(interviewId).session(session);
    if (!interview) {
      throw new AppError('Không tìm thấy lịch phỏng vấn', 404, 'INTERVIEW_NOT_FOUND');
    }
    assertCompanyOwnership(requester, interview.company_id);
    if (interview.status !== 'SCHEDULED') {
      throw new AppError('Lịch phỏng vấn đã kết thúc hoặc bị hủy', 409, 'INTERVIEW_FINALIZED');
    }
    interview.status = input.status;
    interview.result = input.result ?? 'PENDING';
    if (input.notes !== undefined) interview.notes = input.notes;
    await interview.save({ session });

    if (input.status === 'COMPLETED') {
      const activeJob = await JobModel.findOneAndUpdate(
        {
          _id: interview.job_id,
          'company_snapshot.company_id': interview.company_id,
          archived_at: null,
        },
        { $inc: { __v: 1 } },
        { session, new: true, timestamps: false }
      )
        .select('_id')
        .lean();
      if (!activeJob) {
        throw new AppError('Tin tuyển dụng đã bị gỡ', 404, 'JOB_NOT_FOUND');
      }
      const verifiedCompany = await CompanyModel.findOne({
        _id: interview.company_id,
        verified_status: 'VERIFIED',
      })
        .select('_id')
        .session(session)
        .lean();
      if (!verifiedCompany) {
        throw new AppError('Doanh nghiệp chưa được duyệt hoặc đã bị từ chối', 403, 'COMPANY_NOT_VERIFIED');
      }
      const application = await ApplicationModel.findOne({
        _id: interview.application_id,
        company_id: interview.company_id,
        candidate_id: interview.candidate_id,
        job_id: interview.job_id,
      }).session(session);
      if (!application || application.status !== 'INTERVIEW') {
        throw new AppError('Đơn không còn ở bước phỏng vấn', 409, 'INVALID_APPLICATION_STATUS');
      }
      if (input.result === 'FAIL') {
        await transitionApplication(application, 'REJECTED', requester, 'Không đạt phỏng vấn', session);
      }
    }
    return interview;
  });
}
