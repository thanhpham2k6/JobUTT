import { ClientSession, Types } from 'mongoose';
import { ApplicationStatus, IApplicationDocument } from '../../models/application.model';
import { InterviewModel } from '../../models/interview.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';

// Các trạng thái kết thúc không có bước tiếp theo. Cho phép tuyển thẳng
// và nhiều vòng phỏng vấn trước khi đưa ra đề nghị.
const transitions: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  APPLIED: ['SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN'],
  SCREENING: ['INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW: ['INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN'],
  OFFER: ['HIRED', 'REJECTED', 'WITHDRAWN'],
  HIRED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export async function transitionApplication(
  application: IApplicationDocument,
  target: ApplicationStatus,
  requester: AuthUser,
  note: string,
  session: ClientSession
) {
  if (!transitions[application.status].includes(target)) {
    throw new AppError(
      'Không thể chuyển trạng thái đơn ứng tuyển từ ' + application.status + ' sang ' + target,
      409,
      'INVALID_APPLICATION_STATUS'
    );
  }

  // Các đơn cũ có thể còn INTERVIEW dù đã có kết quả FAIL.
  if (target === 'HIRED' || target === 'OFFER' || target === 'INTERVIEW') {
    const failed = await InterviewModel.exists({
      application_id: application._id, status: 'COMPLETED', result: 'FAIL',
    }).session(session);
    if (failed) {
      throw new AppError('Ứng viên đã có kết quả phỏng vấn không đạt', 409, 'INTERVIEW_FAILED');
    }
  }

  const entry = {
    status: target,
    changed_by: new Types.ObjectId(requester.id),
    changed_at: new Date(),
    note,
  };
  if (target === 'INTERVIEW' && application.status_history.at(-1)?.status === target) {
    // Mỗi trạng thái một mốc. Lịch cũ vẫn được giữ trong interviews.
    application.status_history[application.status_history.length - 1] = entry;
  } else {
    application.status_history.push(entry);
  }
  application.status = target;
  await application.save({ session });

  // Đổi ca, gửi offer hoặc kết thúc đơn giải phóng các ca chưa thực hiện.
  // Nếu lịch mới bị trùng, transaction rollback cả thao tác hủy lịch cũ.
  if (target !== 'SCREENING') {
    await InterviewModel.updateMany(
      { application_id: application._id, status: 'SCHEDULED' },
      { $set: { status: 'CANCELLED', result: 'PENDING' } },
      { session }
    );
  }
  return application;
}
