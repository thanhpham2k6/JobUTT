import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { AppError } from '../../utils/app-error';
import * as authService from './auth.service';

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.registerUser(req.body);
    res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản thành công. Vui lòng kiểm tra hộp thư để xác nhận email.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token =
      typeof req.body?.token === 'string'
        ? req.body.token
        : typeof req.query?.token === 'string'
          ? req.query.token
          : '';
    const user = await authService.verifyEmailToken(token);
    res.status(200).json({
      success: true,
      message: 'Xác nhận địa chỉ email thành công!',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

export async function resendVerification(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    let userId: string | undefined = req.user?.id;
    const authHeader = req.headers.authorization;
    if (!userId && authHeader?.startsWith('Bearer ')) {
      try {
        const decoded = jwt.verify(authHeader.slice(7).trim(), env.JWT_SECRET) as { sub?: string };
        userId = decoded.sub;
      } catch {
        // Bỏ qua nếu token cũ không hợp lệ, ưu tiên dùng email truyền trong body
      }
    }

    const result = await authService.resendVerificationEmail({
      userId,
      email: typeof req.body?.email === 'string' ? req.body.email : undefined,
    });
    res.status(200).json({
      success: true,
      message: 'Đã gửi lại email xác nhận. Vui lòng kiểm tra hộp thư của bạn.',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await authService.loginUser(req.body);
    res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function me(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const user = await authService.getCurrentUser(req.user.id);
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (err) {
    next(err);
  }
}
