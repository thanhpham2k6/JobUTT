import { ClientSession, Types } from 'mongoose';
import { ApplicationModel, captureResume } from '../../models/application.model';
import { ResumeModel } from '../../models/resume.model';
import { UserModel } from '../../models/user.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { runInTransaction } from '../../utils/transaction';
import {
  CreateResumeInput,
  ListMyResumesQuery,
  UpdateResumeInput,
} from './resume.schema';

// Đồng bộ cả trường hợp chưa có CV mặc định: hai lần tạo song song sẽ
// tranh chấp cùng phiên bản user, giao dịch sau tự thử lại với dữ liệu mới.
function withResumeWrite<T>(requester: AuthUser, work: (session: ClientSession) => Promise<T>) {
  return runInTransaction(async (session) => {
    const user = await UserModel.updateOne(
      { _id: requester.id, role: 'CANDIDATE', status: 'ACTIVE' },
      { $inc: { __v: 1 } },
      { session, timestamps: false }
    );
    if (!user.matchedCount) throw new AppError('Tài khoản không khả dụng', 403, 'FORBIDDEN');
    return work(session);
  });
}

export async function createResume(input: CreateResumeInput, requester: AuthUser) {
  return withResumeWrite(requester, async (session) => {
    const candidate_id = new Types.ObjectId(requester.id);
    if (input.is_default) {
      await ResumeModel.updateMany(
        { candidate_id, is_default: true },
        { $set: { is_default: false } },
        { session }
      );
    }
    const [created] = await ResumeModel.create([{ ...input, candidate_id }], { session });
    return created;
  });
}

export async function listMyResumes(query: ListMyResumesQuery, requester: AuthUser) {
  const filter = { candidate_id: new Types.ObjectId(requester.id), archived_at: null };
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    ResumeModel.find(filter)
      .sort({ is_default: -1, updated_at: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    ResumeModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function getResumeById(resumeId: string, requester: AuthUser) {
  const resume = await ResumeModel.findOne({ _id: resumeId, archived_at: null }).lean();
  if (!resume) {
    throw new AppError('Không tìm thấy hồ sơ CV', 404, 'RESUME_NOT_FOUND');
  }

  if (
    requester.role !== 'ADMIN' &&
    resume.candidate_id.toString() !== requester.id
  ) {
    throw new AppError(
      'Bạn không có quyền xem hồ sơ CV của ứng viên khác',
      403,
      'FORBIDDEN'
    );
  }

  return resume;
}

async function getEditableResume(
  resumeId: string,
  requester: AuthUser,
  session: ClientSession
) {
  const resume = await ResumeModel.findOne({ _id: resumeId, archived_at: null }).session(session);
  if (!resume) {
    throw new AppError('Không tìm thấy hồ sơ CV', 404, 'RESUME_NOT_FOUND');
  }

  if (resume.candidate_id.toString() !== requester.id) {
    throw new AppError(
      'Bạn không có quyền chỉnh sửa hồ sơ CV của ứng viên khác',
      403,
      'FORBIDDEN'
    );
  }

  // Một số đơn cũ chỉ lưu resume_id. Giữ lại bản cuối cùng còn biết trước
  // lần sửa hoặc ẩn đầu tiên, phân biệt với bản chụp chính xác khi nộp.
  await ApplicationModel.updateMany(
    { candidate_id: resume.candidate_id, resume_id: resume._id, resume_snapshot: null },
    { $set: {
      resume_snapshot: captureResume(resume.toObject()),
      resume_snapshot_source: 'BEFORE_EDIT',
    } },
    { session, overwriteImmutable: true, timestamps: false, runValidators: true }
  );
  return resume;
}

export async function updateResume(
  resumeId: string,
  input: UpdateResumeInput,
  requester: AuthUser
) {
  return withResumeWrite(requester, async (session) => {
    const resume = await getEditableResume(resumeId, requester, session);
    if (input.is_default && !resume.is_default) {
      await ResumeModel.updateMany(
        { candidate_id: resume.candidate_id, is_default: true },
        { $set: { is_default: false } },
        { session }
      );
    }
    resume.set(input);
    return resume.save({ session });
  });
}

export async function deleteResume(resumeId: string, requester: AuthUser) {
  return withResumeWrite(requester, async (session) => {
    const resume = await getEditableResume(resumeId, requester, session);
    const wasDefault = resume.is_default;
    resume.archived_at = new Date();
    resume.is_default = false;
    await resume.save({ session });
    if (wasDefault) {
      await ResumeModel.findOneAndUpdate(
        { candidate_id: resume.candidate_id, archived_at: null },
        { $set: { is_default: true } },
        { sort: { updated_at: -1, _id: -1 }, session }
      );
    }
    return { _id: resume._id.toString() };
  });
}
