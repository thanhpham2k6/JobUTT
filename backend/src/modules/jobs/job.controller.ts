import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListJobsQuery, SearchJobsQuery } from './job.schema';
import * as jobService from './job.service';

export async function createJob(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const job = await jobService.createJob(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Đăng tin tuyển dụng thành công',
      data: job,
    });
  } catch (err) {
    next(err);
  }
}

export async function listJobs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await jobService.listJobs(req.query as unknown as ListJobsQuery, req.user);
    res.status(200).json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function searchJobs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await jobService.searchJobs(req.query as unknown as SearchJobsQuery);
    res.status(200).json({
      success: true,
      data: {
        results: result.results,
        by_city: result.by_city,
        by_work_mode: result.by_work_mode,
        by_salary_bucket: result.by_salary_bucket,
        by_skills: result.by_skills,
      },
      pagination: result.pagination,
    });
  } catch (err) {
    next(err);
  }
}

export async function getJobById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const job = await jobService.getJobById(req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: job,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateJob(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const job = await jobService.updateJob(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Cập nhật tin tuyển dụng thành công',
      data: job,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteJob(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const deleted = await jobService.deleteJob(req.params.id, req.user);
    res.status(200).json({
      success: true,
      message: 'Xóa tin tuyển dụng thành công',
      data: deleted,
    });
  } catch (err) {
    next(err);
  }
}
