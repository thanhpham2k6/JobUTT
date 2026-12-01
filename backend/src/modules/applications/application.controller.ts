import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListApplicationsQuery } from './application.schema';
import * as applicationService from './application.service';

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
