import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListUsersQuery } from './user.schema';
import * as userService from './user.service';

export async function listUsers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await userService.listUsers(req.query as unknown as ListUsersQuery);
    res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function getUserById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const user = await userService.getUserById(req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUserStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const user = await userService.updateUserStatus(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Cập nhật trạng thái tài khoản thành công',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}
