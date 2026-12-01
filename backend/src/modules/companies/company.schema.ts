import { z } from 'zod';
import { COMPANY_VERIFIED_STATUSES } from '../../models/company.model';
import { paginationQuerySchema } from '../../utils/pagination';

export const createCompanyBodySchema = z.object({
  tax_code: z.string().trim().min(5, 'Mã số thuế tối thiểu 5 ký tự').max(30),
  name: z.string().trim().min(2, 'Tên doanh nghiệp tối thiểu 2 ký tự').max(200),
  logo_url: z.string().trim().url('logo_url phải là URL hợp lệ').or(z.literal('')).default(''),
  size: z.string().trim().max(50).default(''),
  address: z.string().trim().max(300).default(''),
  city: z.string().trim().max(100).default(''),
  description: z.string().trim().max(2000).default(''),
});

export const updateCompanyBodySchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    logo_url: z.string().trim().url('logo_url phải là URL hợp lệ').or(z.literal('')).optional(),
    size: z.string().trim().max(50).optional(),
    address: z.string().trim().max(300).optional(),
    city: z.string().trim().max(100).optional(),
    description: z.string().trim().max(2000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Cần cung cấp ít nhất một trường để cập nhật',
  });

export const verifyCompanyBodySchema = z.object({
  verified_status: z.enum(['VERIFIED', 'REJECTED'], {
    errorMap: () => ({ message: 'Trạng thái duyệt phải là VERIFIED hoặc REJECTED' }),
  }),
});

export const listCompaniesQuerySchema = paginationQuerySchema.extend({
  verified_status: z.enum(COMPANY_VERIFIED_STATUSES).optional(),
  city: z.string().trim().min(1).optional(),
});

export type CreateCompanyInput = z.infer<typeof createCompanyBodySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanyBodySchema>;
export type VerifyCompanyInput = z.infer<typeof verifyCompanyBodySchema>;
export type ListCompaniesQuery = z.infer<typeof listCompaniesQuerySchema>;
