import { FilterQuery, Types } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { CompanyModel, ICompanyDocument } from '../../models/company.model';
import { InterviewModel } from '../../models/interview.model';
import { JobModel } from '../../models/job.model';
import { UserModel } from '../../models/user.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { runInTransaction } from '../../utils/transaction';
import {
  CreateCompanyInput,
  ListCompaniesQuery,
  UpdateCompanyInput,
  VerifyCompanyInput,
} from './company.schema';

export async function createCompany(input: CreateCompanyInput, requester: AuthUser) {
  return runInTransaction(async (session) => {
    // Gắn HR bằng điều kiện ghi trong DB. Hai yêu cầu đồng thời không thể
    // cùng tạo thành công rồi ghi đè company_id của nhau.
    const companyId = new Types.ObjectId();
    const linked = await UserModel.updateOne(
      { _id: requester.id, role: 'HR', status: 'ACTIVE', company_id: null },
      { $set: { company_id: companyId } },
      { session }
    );
    if (!linked.matchedCount) {
      throw new AppError(
        'Tài khoản HR đã thuộc về một doanh nghiệp khác',
        400,
        'HR_ALREADY_HAS_COMPANY'
      );
    }
    const [company] = await CompanyModel.create(
      [{ ...input, _id: companyId, verified_status: 'PENDING' }],
      { session }
    );
    return company;
  });
}

export async function listCompanies(query: ListCompaniesQuery) {
  const filter: FilterQuery<ICompanyDocument> = {};
  if (query.verified_status) filter.verified_status = query.verified_status;
  if (query.city) filter.city = query.city;

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    CompanyModel.find(filter)
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    CompanyModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function getCompanyById(companyId: string) {
  const company = await CompanyModel.findById(companyId).lean();
  if (!company) {
    throw new AppError('Không tìm thấy doanh nghiệp', 404, 'COMPANY_NOT_FOUND');
  }
  return company;
}

export async function updateCompany(
  companyId: string,
  input: UpdateCompanyInput,
  requester: AuthUser
) {
  assertCompanyOwnership(requester, companyId);

  return runInTransaction(async (session) => {
    const updated = await CompanyModel.findByIdAndUpdate(companyId, input, {
      new: true,
      runValidators: true,
      session,
    }).lean();
    if (!updated) {
      throw new AppError('Không tìm thấy doanh nghiệp', 404, 'COMPANY_NOT_FOUND');
    }
    return updated;
  });
}

export async function verifyCompany(companyId: string, input: VerifyCompanyInput) {
  return runInTransaction(async (session) => {
    const updated = await CompanyModel.findByIdAndUpdate(
      companyId,
      { $set: { verified_status: input.verified_status }, $inc: { __v: 1 } },
      { new: true, runValidators: true, session }
    ).lean();
    if (!updated) {
      throw new AppError('Không tìm thấy doanh nghiệp', 404, 'COMPANY_NOT_FOUND');
    }
    if (updated.verified_status === 'REJECTED') {
      // Cùng ghi vào jobs với giao dịch nộp đơn và đặt lịch phỏng vấn.
      // Đóng các tin OPEN chưa gỡ và chạm __v trên tin CLOSED chưa gỡ (không đổi updated_at,
      // giữ nguyên DRAFT) để bắt buộc tạo WriteConflict với mọi scheduleInterview đồng thời.
      await JobModel.updateMany(
        { 'company_snapshot.company_id': updated._id, status: 'OPEN', archived_at: null },
        { $set: { status: 'CLOSED' }, $inc: { __v: 1 } },
        { session }
      );
      await JobModel.updateMany(
        { 'company_snapshot.company_id': updated._id, status: 'CLOSED', archived_at: null },
        { $inc: { __v: 1 } },
        { session, timestamps: false }
      );
      await InterviewModel.updateMany(
        { company_id: updated._id, status: 'SCHEDULED' },
        { $set: { status: 'CANCELLED', result: 'PENDING' } },
        { session }
      );
    }
    // Khi duyệt lại, HR phải chủ động mở tin còn phù hợp.
    return updated;
  });
}
