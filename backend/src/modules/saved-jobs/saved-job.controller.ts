import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListSavedJobsQuery } from './saved-job.schema';
import * as savedJobService from './saved-job.service';

export async function saveJob(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const saved = await savedJobService.saveJob(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Đã lưu tin tuyển dụng',
      data: saved,
    });
  } catch (err) {
    next(err);
  }
}

export async function listSavedJobs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await savedJobService.listSavedJobs(
      req.query as unknown as ListSavedJobsQuery,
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

export async function unsaveJob(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await savedJobService.unsaveJob(req.params.jobId, req.user);
    res.status(200).json({
      success: true,
      message: 'Đã bỏ lưu tin tuyển dụng',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
