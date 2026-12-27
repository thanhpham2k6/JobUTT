// Chỉ tổng hợp số đơn trước phân trang. Hai view phụ không trả tên người,
// email, liên kết họp, nội dung CV hoặc ghi chú của HR.
const oldViews = require('./20261209000001-create-readonly-views');
const role = 'readJobuttViewsOnly';
const helpers = ['v_report_jobs', 'v_report_interviews'];
const statuses = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN'];

async function ensureView(db, name, viewOn, pipeline) {
  const current = await db.listCollections({ name }).next();
  if (!current) return db.createCollection(name, { viewOn, pipeline });
  if (current.type !== 'view' || current.options.viewOn !== viewOn) {
    throw new Error('Tên view đã được sử dụng: ' + name);
  }
  return db.command({ collMod: name, viewOn, pipeline });
}

async function updateReportRole(db, action) {
  // Atlas quản lý custom role qua giao diện quản trị, ngoài migrate-mongo.
  if (process.env.MONGO_REPORT_ROLE_MANAGED === 'external') return;
  const { roles } = await db.command({ rolesInfo: role });
  if (!roles.length) throw new Error('Chưa khởi tạo readJobuttViewsOnly. Xem docs/DEPLOY_GUIDE.md.');
  await db.command({
    [action]: role,
    privileges: helpers.map(collection => ({
      resource: { db: db.databaseName, collection }, actions: ['find'],
    })),
  });
}

module.exports = {
  async up(db) {
    await db.collection('interviews').createIndex(
      { job_id: 1, company_id: 1, status: 1 },
      { name: 'idx_interviews_job_company_status' }
    );
    await ensureView(db, helpers[0], 'jobs', [
      { $project: { title: 1, status: 1, hiring_quota: 1, 'company_snapshot.name': 1, 'company_snapshot.company_id': 1 } },
    ]);
    await ensureView(db, helpers[1], 'interviews', [
      { $project: { _id: 0, application_id: 1, company_id: 1, job_id: 1, status: 1 } },
    ]);
    await updateReportRole(db, 'grantPrivilegesToRole');

    const byStatus = Object.fromEntries(statuses.map(status => [
      status, { $sum: { $cond: [{ $eq: ['$status', status] }, 1, 0] } },
    ]));
    await ensureView(db, 'v_recruitment_funnel', 'applications', [
      { $group: {
        _id: { company_id: '$company_id', job_id: '$job_id' },
        total_applications: { $sum: 1 },
        ...byStatus,
      } },
      { $project: {
        _id: 0,
        company_id: '$_id.company_id',
        job_id: '$_id.job_id',
        total_applications: 1,
        by_status: Object.fromEntries(statuses.map(status => [status, '$' + status])),
        hire_rate_pct: { $round: [{ $multiply: [{ $divide: ['$HIRED', '$total_applications'] }, 100] }, 2] },
      } },
    ]);

    const skills = await db.listCollections({ name: 'v_hot_skills_stats' }).next();
    if (!skills || skills.type !== 'view') throw new Error('Thiếu view kỹ năng từ migration v2');
    const pipeline = skills.options.pipeline;
    pipeline[0] = { $match: {
      status: 'OPEN', archived_at: null,
      $expr: { $and: [
        { $gt: ['$deadline', '$$NOW'] },
        { $lt: ['$applied_count', '$max_applications'] },
        { $lt: ['$hired_count', '$hiring_quota'] },
      ] },
    } };
    await ensureView(db, 'v_hot_skills_stats', 'jobs', pipeline);
  },

  async down(db) {
    await oldViews.up(db);
    await updateReportRole(db, 'revokePrivilegesFromRole');
    for (const name of helpers) {
      const item = await db.listCollections({ name }).next();
      if (item?.type === 'view') await db.collection(name).drop();
    }
    await db.collection('interviews').dropIndex('idx_interviews_job_company_status');
  },
};
