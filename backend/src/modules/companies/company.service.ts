import { FilterQuery } from 'mongoose';
import { assertCompanyOwnership } from '../../middlewares/auth.middleware';
import { CompanyModel, ICompanyDocument } from '../../models/company.model';
import { UserModel } from '../../models/user.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import {
  CreateCompanyInput,
  ListCompaniesQuery,
  UpdateCompanyInput,
  VerifyCompanyInput,
} from './company.schema';

export async function createCompany(input: CreateCompanyInput, requester: AuthUser) {
  if (requester.company_id) {
    throw new AppError(
      'Tài khoản HR đã thuộc về một doanh nghiệp khác',
      400,
      'HR_ALREADY_HAS_COMPANY'
    );
  }

  const company = await CompanyModel.create({
    tax_code: input.tax_code,
    name: input.name,
    logo_url: input.logo_url,
    size: input.size,
    address: input.address,
    city: input.city,
    description: input.description,
    verified_status: 'PENDING',
  });

  await UserModel.findByIdAndUpdate(requester.id, { company_id: company._id });

  return company;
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

  const updated = await CompanyModel.findByIdAndUpdate(companyId, input, {
    new: true,
    runValidators: true,
  }).lean();

  if (!updated) {
    throw new AppError('Không tìm thấy doanh nghiệp', 404, 'COMPANY_NOT_FOUND');
  }

  return updated;
}

export async function verifyCompany(companyId: string, input: VerifyCompanyInput) {
  const updated = await CompanyModel.findByIdAndUpdate(
    companyId,
    { verified_status: input.verified_status },
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError('Không tìm thấy doanh nghiệp', 404, 'COMPANY_NOT_FOUND');
  }

  return updated;
}
