import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListApplicationsQuery } from './application.schema';
import * as applicationService from './application.service';

export async function applyToJob(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await applicationService.applyToJob(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Nộp đơn ứng tuyển thành công (ACID Transaction)',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateApplicationStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const data = await applicationService.updateApplicationStatus(req.params.id, req.body, req.user);
    res.status(200).json({ success: true, message: 'Đã cập nhật trạng thái đơn ứng tuyển', data });
  } catch (err) {
    next(err);
  }
}

export async function hireApplication(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await applicationService.hireApplication(
      req.params.id,
      req.body ?? {},
      req.user
    );
    res.status(200).json({
      success: true,
      message: result.auto_closed
        ? 'Chốt trúng tuyển HIRED thành công — tin tuyển dụng đã tự động đóng (CLOSED)'
        : 'Chốt trúng tuyển HIRED thành công',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function listApplications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await applicationService.listApplications(
      req.query as unknown as ListApplicationsQuery,
      req.user
    );
    res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function getApplicationById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const application = await applicationService.getApplicationById(
      req.params.id,
      req.user
    );
    res.status(200).json({
      success: true,
      data: application,
    });
  } catch (err) {
    next(err);
  }
}
