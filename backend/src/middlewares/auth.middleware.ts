import { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { UserModel, UserRole } from '../models/user.model';
import { AuthUser } from '../types/express';
import { AppError } from '../utils/app-error';

interface JwtPayload {
  sub: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export const authenticate: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Thiếu Bearer token xác thực', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Token xác thực không hợp lệ', 401, 'UNAUTHORIZED');
    }

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    } catch {
      throw new AppError('Token không hợp lệ hoặc đã hết hạn', 401, 'INVALID_TOKEN');
    }

    const user = await UserModel.findById(payload.sub)
      .select('email role status company_id email_verified')
      .lean();

    if (!user) {
      throw new AppError('Người dùng không tồn tại', 401, 'UNAUTHORIZED');
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError(
        'Tài khoản đã bị khóa bởi quản trị viên',
        403,
        'ACCOUNT_LOCKED'
      );
    }

    if (env.REQUIRE_EMAIL_VERIFICATION && user.email_verified === false) {
      throw new AppError('Vui lòng xác nhận email trước khi tiếp tục', 403, 'EMAIL_NOT_VERIFIED');
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      company_id: user.company_id ? user.company_id.toString() : null,
    };

    next();
  } catch (err) {
    next(err);
  }
};

export function authorizeRoles(...roles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED'));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(
        new AppError(
          `Vai trò ${req.user.role} không có quyền thực hiện thao tác này`,
          403,
          'FORBIDDEN'
        )
      );
      return;
    }

    next();
  };
}

export function assertCompanyOwnership(
  user: AuthUser,
  resourceCompanyId: Types.ObjectId | string | null | undefined
): void {
  if (user.role === 'ADMIN') {
    return;
  }

  if (user.role !== 'HR') {
    throw new AppError('Chỉ HR hoặc ADMIN mới có quyền thao tác tài nguyên doanh nghiệp', 403, 'FORBIDDEN');
  }

  if (!user.company_id) {
    throw new AppError(
      'Tài khoản HR chưa được gắn với doanh nghiệp nào',
      403,
      'COMPANY_REQUIRED'
    );
  }

  const targetId = resourceCompanyId ? resourceCompanyId.toString() : null;
  if (!targetId || targetId !== user.company_id) {
    throw new AppError(
      'Không có quyền truy cập hoặc chỉnh sửa tài nguyên của doanh nghiệp khác',
      403,
      'COMPANY_FORBIDDEN'
    );
  }
}

export function requireCompanyOwnership(
  resolveCompanyId?: (req: Request) => string | undefined
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
      }

      if (req.user.role === 'ADMIN') {
        next();
        return;
      }

      if (req.user.role !== 'HR' || !req.user.company_id) {
        throw new AppError(
          'Tài khoản HR chưa được gắn với doanh nghiệp hợp lệ',
          403,
          'COMPANY_FORBIDDEN'
        );
      }

      if (resolveCompanyId) {
        const targetCompanyId = resolveCompanyId(req);
        assertCompanyOwnership(req.user, targetCompanyId);
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
