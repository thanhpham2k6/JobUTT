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

  // Một lượt đọc cho cả trang và tổng. Chỉ ghép thông tin của các tin trên trang này.
  const [page] = await view.aggregate([
    { $match: filter },
    { $facet: {
      count: [{ $count: 'total' }],
      rows: [
        { $sort: { total_applications: -1, hire_rate_pct: -1, company_id: 1, job_id: 1 } },
        { $skip: skip },
        { $limit: query.limit },
        { $lookup: {
          from: 'v_report_jobs', localField: 'job_id', foreignField: '_id', as: 'jobs',
        } },
        { $lookup: {
          from: 'v_report_interviews',
          let: { job: '$job_id', company: '$company_id' },
          pipeline: [
            { $match: {
              status: { $in: ['SCHEDULED', 'COMPLETED'] },
              $expr: { $and: [
                { $eq: ['$job_id', '$$job'] },
                { $eq: ['$company_id', '$$company'] },
              ] },
            } },
            { $group: {
              _id: '$application_id',
              scheduled: { $sum: { $cond: [{ $eq: ['$status', 'SCHEDULED'] }, 1, 0] } },
              completed: { $max: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
            } },
            { $group: {
              _id: null, scheduled: { $sum: '$scheduled' }, reached: { $sum: '$completed' },
            } },
          ],
          as: 'stats',
        } },
        { $set: {
          company_name: { $ifNull: [{ $first: '$jobs.company_snapshot.name' }, ''] },
          job_title: { $ifNull: [{ $first: '$jobs.title' }, ''] },
          job_status: { $ifNull: [{ $first: '$jobs.status' }, ''] },
          hiring_quota: { $ifNull: [{ $first: '$jobs.hiring_quota' }, 0] },
          scheduled_interviews: { $ifNull: [{ $first: '$stats.scheduled' }, 0] },
          reached_interview_count: { $ifNull: [{ $first: '$stats.reached' }, 0] },
        } },
        { $set: { interview_rate_pct: { $round: [
          { $multiply: [{ $divide: ['$reached_interview_count', '$total_applications'] }, 100] }, 2,
        ] } } },
        { $unset: ['stats', 'jobs'] },
      ],
    } },
  ]).toArray();
  const items = page?.rows ?? [];
  const total = page?.count?.[0]?.total ?? 0;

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
