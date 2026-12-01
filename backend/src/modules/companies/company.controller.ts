import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/app-error';
import { ListCompaniesQuery } from './company.schema';
import * as companyService from './company.service';

export async function createCompany(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const company = await companyService.createCompany(req.body, req.user);
    res.status(201).json({
      success: true,
      message: 'Đăng ký hồ sơ doanh nghiệp thành công (chờ ADMIN xác thực)',
      data: company,
    });
  } catch (err) {
    next(err);
  }
}

export async function listCompanies(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await companyService.listCompanies(
      req.query as unknown as ListCompaniesQuery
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

export async function getCompanyById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const company = await companyService.getCompanyById(req.params.id);
    res.status(200).json({
      success: true,
      data: company,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCompany(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Chưa xác thực người dùng', 401, 'UNAUTHORIZED');
    }
    const company = await companyService.updateCompany(req.params.id, req.body, req.user);
    res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin doanh nghiệp thành công',
      data: company,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyCompany(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const company = await companyService.verifyCompany(req.params.id, req.body);
    res.status(200).json({
      success: true,
      message: `Đã cập nhật trạng thái xác thực doanh nghiệp thành ${company.verified_status}`,
      data: company,
    });
  } catch (err) {
    next(err);
  }
}
