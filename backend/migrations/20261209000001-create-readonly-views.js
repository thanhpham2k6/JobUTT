// =========================================================
// Migration v2: Khởi tạo 2 Read-only Views thống kê cho JobUTT
//  - v_recruitment_funnel: Phễu tuyển dụng theo công ty & tin đăng
//  - v_hot_skills_stats: Thống kê kỹ năng hot & mức lương trung bình
// Tên 2 Views khớp tuyệt đối với custom role readJobuttViewsOnly
// của tài khoản jobutt_report_ro (docker/init-users.js).
// =========================================================

const VIEWS = [
  {
    name: 'v_recruitment_funnel',
    viewOn: 'applications',
    pipeline: [
      {
        $group: {
          _id: {
            company_id: '$company_id',
            job_id: '$job_id',
          },
          total_applications: { $sum: 1 },
          applied_count: {
            $sum: { $cond: [{ $eq: ['$status', 'APPLIED'] }, 1, 0] },
          },
          screening_count: {
            $sum: { $cond: [{ $eq: ['$status', 'SCREENING'] }, 1, 0] },
          },
          interview_count: {
            $sum: { $cond: [{ $eq: ['$status', 'INTERVIEW'] }, 1, 0] },
          },
          offer_count: {
            $sum: { $cond: [{ $eq: ['$status', 'OFFER'] }, 1, 0] },
          },
          hired_count: {
            $sum: { $cond: [{ $eq: ['$status', 'HIRED'] }, 1, 0] },
          },
          rejected_count: {
            $sum: { $cond: [{ $eq: ['$status', 'REJECTED'] }, 1, 0] },
          },
          withdrawn_count: {
            $sum: { $cond: [{ $eq: ['$status', 'WITHDRAWN'] }, 1, 0] },
          },
          reached_interview_count: {
            $sum: {
              $cond: [
                { $in: ['$status', ['INTERVIEW', 'OFFER', 'HIRED']] },
                1,
                0,
              ],
            },
          },
        },
      },
      {
        $lookup: {
          from: 'jobs',
          localField: '_id.job_id',
          foreignField: '_id',
          as: 'job_doc',
        },
      },
      {
        $unwind: {
          path: '$job_doc',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: 'interviews',
          let: { jid: '$_id.job_id', cid: '$_id.company_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$job_id', '$$jid'] },
                    { $eq: ['$company_id', '$$cid'] },
                  ],
                },
              },
            },
            { $count: 'count' },
          ],
          as: 'interview_stats',
        },
      },
      {
        $project: {
          _id: 0,
          company_id: '$_id.company_id',
          job_id: '$_id.job_id',
          company_name: { $ifNull: ['$job_doc.company_snapshot.name', ''] },
          job_title: { $ifNull: ['$job_doc.title', ''] },
          job_status: { $ifNull: ['$job_doc.status', ''] },
          hiring_quota: { $ifNull: ['$job_doc.hiring_quota', 0] },
          total_applications: 1,
          scheduled_interviews: {
            $ifNull: [{ $arrayElemAt: ['$interview_stats.count', 0] }, 0],
          },
          by_status: {
            APPLIED: '$applied_count',
            SCREENING: '$screening_count',
            INTERVIEW: '$interview_count',
            OFFER: '$offer_count',
            HIRED: '$hired_count',
            REJECTED: '$rejected_count',
            WITHDRAWN: '$withdrawn_count',
          },
          interview_rate_pct: {
            $cond: [
              { $gt: ['$total_applications', 0] },
              {
                $round: [
                  {
                    $multiply: [
                      { $divide: ['$reached_interview_count', '$total_applications'] },
                      100,
                    ],
                  },
                  2,
                ],
              },
              0,
            ],
          },
          hire_rate_pct: {
            $cond: [
              { $gt: ['$total_applications', 0] },
              {
                $round: [
                  {
                    $multiply: [
                      { $divide: ['$hired_count', '$total_applications'] },
                      100,
                    ],
                  },
                  2,
                ],
              },
              0,
            ],
          },
        },
      },
      {
        $sort: {
          total_applications: -1,
          hire_rate_pct: -1,
        },
      },
    ],
  },
  {
    name: 'v_hot_skills_stats',
    viewOn: 'jobs',
    pipeline: [
      {
        $match: {
          status: 'OPEN',
        },
      },
      {
        $unwind: '$skills',
      },
      {
        $project: {
          skill_normalized: {
            $toLower: {
              $trim: { input: '$skills' },
            },
          },
          display_name: {
            $trim: { input: '$skills' },
          },
          salary_min: '$salary_range.min',
          salary_max: '$salary_range.max',
          salary_mid: { $avg: ['$salary_range.min', '$salary_range.max'] },
        },
      },
      {
        $match: {
          skill_normalized: { $ne: '' },
        },
      },
      {
        $group: {
          _id: '$skill_normalized',
          display_name: { $first: '$display_name' },
          job_count: { $sum: 1 },
          avg_salary_min: { $avg: '$salary_min' },
          avg_salary_max: { $avg: '$salary_max' },
          avg_salary: { $avg: '$salary_mid' },
        },
      },
      {
        $project: {
          _id: 0,
          skill: '$_id',
          display_name: 1,
          job_count: 1,
          avg_salary_min: { $round: ['$avg_salary_min', 0] },
          avg_salary_max: { $round: ['$avg_salary_max', 0] },
          avg_salary: { $round: ['$avg_salary', 0] },
        },
      },
      {
        $sort: {
          job_count: -1,
          avg_salary: -1,
          skill: 1,
        },
      },
    ],
  },
];

async function namespaceExists(db, name) {
  const existing = await db.listCollections({ name }, { nameOnly: true }).toArray();
  return existing.length > 0;
}

module.exports = {
  async up(db) {
    for (const view of VIEWS) {
      const exists = await namespaceExists(db, view.name);
      if (exists) {
        await db.command({
          collMod: view.name,
          viewOn: view.viewOn,
          pipeline: view.pipeline,
        });
      } else {
        await db.createCollection(view.name, {
          viewOn: view.viewOn,
          pipeline: view.pipeline,
        });
      }
    }
  },

  async down(db) {
    for (const view of [...VIEWS].reverse()) {
      const exists = await namespaceExists(db, view.name);
      if (exists) {
        await db.collection(view.name).drop();
      }
    }
  },
};
