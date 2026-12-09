import { Types } from 'mongoose';
import { getReportConnection } from '../../config/db';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { HotSkillsQuery, RecruitmentFunnelQuery } from './analytics.schema';

export async function getRecruitmentFunnel(
  query: RecruitmentFunnelQuery,
  requester: AuthUser
) {
  const reportDb = getReportConnection().db;
  if (!reportDb) {
    throw new AppError('Kết nối báo cáo chỉ đọc chưa sẵn sàng', 503, 'REPORT_DB_UNAVAILABLE');
  }

  const filter: Record<string, unknown> = {};

  if (requester.role === 'HR') {
    if (!requester.company_id) {
      throw new AppError(
        'Tài khoản HR chưa thuộc doanh nghiệp nào để xem thống kê phễu tuyển dụng',
        403,
        'COMPANY_REQUIRED'
      );
    }
    filter.company_id = new Types.ObjectId(requester.company_id);
  } else if (requester.role === 'ADMIN' && query.company_id) {
    filter.company_id = new Types.ObjectId(query.company_id);
  }

  if (query.job_id) {
    filter.job_id = new Types.ObjectId(query.job_id);
  }

  const view = reportDb.collection('v_recruitment_funnel');
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    view.find(filter).skip(skip).limit(query.limit).toArray(),
    view.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function getHotSkillsStats(query: HotSkillsQuery) {
  const reportDb = getReportConnection().db;
  if (!reportDb) {
    throw new AppError('Kết nối báo cáo chỉ đọc chưa sẵn sàng', 503, 'REPORT_DB_UNAVAILABLE');
  }

  const view = reportDb.collection('v_hot_skills_stats');
  const items = await view.find({}).limit(query.limit).toArray();

  return items;
}
