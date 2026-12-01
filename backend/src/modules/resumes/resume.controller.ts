import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListMyResumesQuery } from './resume.schema';
import * as resumeService from './resume.service';

export async function createResume(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const resume = await resumeService.createResume(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Tạo hồ sơ CV thành công',
      data: resume,
    });
  } catch (err) {
    next(err);
  }
}

export async function listMyResumes(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await resumeService.listMyResumes(
      req.query as unknown as ListMyResumesQuery,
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

export async function getResumeById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const resume = await resumeService.getResumeById(req.params.id, req.user);
    res.status(200).json({
      success: true,
      data: resume,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateResume(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const resume = await resumeService.updateResume(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Cập nhật hồ sơ CV thành công',
      data: resume,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteResume(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const deleted = await resumeService.deleteResume(req.params.id, req.user);
    res.status(200).json({
      success: true,
      message: 'Xóa hồ sơ CV thành công',
      data: deleted,
    });
  } catch (err) {
    next(err);
  }
}
