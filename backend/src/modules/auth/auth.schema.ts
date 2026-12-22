import { z } from 'zod';

export const registerBodySchema = z.object({
  email: z.string().trim().email('Email không hợp lệ').toLowerCase(),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự').max(128),
  full_name: z.string().trim().min(2, 'Họ tên tối thiểu 2 ký tự').max(120),
  role: z.enum(['CANDIDATE', 'HR'], {
    errorMap: () => ({ message: 'Chỉ được đăng ký vai trò CANDIDATE hoặc HR' }),
  }),
});

export const loginBodySchema = z.object({
  email: z.string().trim().email('Email không hợp lệ').toLowerCase(),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

export const verifyEmailTokenSchema = z.object({
  token: z.string().trim().min(16, 'Mã xác nhận email không hợp lệ'),
});

export const resendVerificationBodySchema = z.object({
  email: z.string().trim().email('Email không hợp lệ').toLowerCase().optional(),
});

export type RegisterInput = z.infer<typeof registerBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailTokenSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationBodySchema>;
