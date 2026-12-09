import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListInterviewsQuery } from './interview.schema';
import * as interviewService from './interview.service';

export async function scheduleInterview(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await interviewService.scheduleInterview(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Đặt lịch phỏng vấn thành công (ACID Transaction)',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function listInterviews(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await interviewService.listInterviews(
      req.query as unknown as ListInterviewsQuery,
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

export async function updateInterviewStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const interview = await interviewService.updateInterviewStatus(
      req.params.id,
      req.body,
      req.user
    );
    res.status(200).json({
      success: true,
      message: `Đã cập nhật trạng thái lịch phỏng vấn sang ${interview.status}`,
      data: interview,
    });
  } catch (err) {
    next(err);
  }
}
