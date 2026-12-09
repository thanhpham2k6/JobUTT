import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { HotSkillsQuery, RecruitmentFunnelQuery } from './analytics.schema';
import * as analyticsService from './analytics.service';

export async function getRecruitmentFunnel(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const result = await analyticsService.getRecruitmentFunnel(
      req.query as unknown as RecruitmentFunnelQuery,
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

export async function getHotSkills(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const items = await analyticsService.getHotSkillsStats(
      req.query as unknown as HotSkillsQuery
    );
    res.status(200).json({
      success: true,
      data: items,
    });
  } catch (err) {
    next(err);
  }
}
