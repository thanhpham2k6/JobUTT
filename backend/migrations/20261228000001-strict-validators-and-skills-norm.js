/**
 * Migration v6:
 *  1. Preflight + Backfill `jobs.skills_normalized` (không đổi `skills[]` gốc hay `updated_at`)
 *     và tạo Multikey Index `idx_jobs_skills_norm_status_created`.
 *  2. Siết validator tầng MongoDB ($jsonSchema + $expr) cho:
 *     - `interviews`: SCHEDULED bắt buộc ngày chuẩn UTC+7, time_slot HH:MM-HH:MM (start < end),
 *       slot_minutes === $range(startMin, endMin); bảo toàn lịch COMPLETED/CANCELLED cũ.
 *     - `jobs`: 0 <= hired_count <= applied_count <= max_applications,
 *       hired_count <= hiring_quota <= max_applications, salary_range.min <= salary_range.max,
 *       khai báo kiểu cho archived_at & skills_normalized.
 *     - `resumes` & `applications`: khai báo kiểu tùy chọn cho archived_at, resume_snapshot,
 *       resume_snapshot_source, job_snapshot (tương thích 100% hồ sơ cũ).
 */

const SKILL_NORM_INDEX = 'idx_jobs_skills_norm_status_created';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

async function getCurrentValidator(db, name) {
  const meta = await db.listCollections({ name }, { nameOnly: false }).next();
  if (!meta) throw new Error(`Thiếu collection ${name}`);
  return meta.options?.validator ?? null;
}

function extractBaseJsonSchema(validator) {
  if (!validator) return null;
  if (validator.$jsonSchema) return clone(validator.$jsonSchema);
  if (Array.isArray(validator.$and)) {
    const found = validator.$and.find((item) => item && item.$jsonSchema);
    if (found) return clone(found.$jsonSchema);
  }
  return null;
}

function buildJobsExpr() {
  return {
    $and: [
      { $gte: ['$hired_count', 0] },
      { $gte: ['$applied_count', 0] },
      { $lte: ['$hired_count', '$applied_count'] },
      { $lte: ['$applied_count', '$max_applications'] },
      { $lte: ['$hired_count', '$hiring_quota'] },
      { $lte: ['$hiring_quota', '$max_applications'] },
      { $lte: ['$salary_range.min', '$salary_range.max'] },
    ],
  };
}

function buildInterviewsExpr() {
  return {
    $cond: [
      { $ne: ['$status', 'SCHEDULED'] },
      true,
      {
        $and: [
          { $eq: [{ $type: '$interview_date' }, 'date'] },
          { $eq: [{ $mod: [{ $toLong: '$interview_date' }, 86400000] }, 0] },
          { $eq: [{ $type: '$time_slot' }, 'string'] },
          {
            $regexMatch: {
              input: '$time_slot',
              regex: '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$',
            },
          },
          { $isArray: '$slot_minutes' },
          {
            $let: {
              vars: {
                startMin: {
                  $add: [
                    { $multiply: [{ $toInt: { $substrBytes: ['$time_slot', 0, 2] } }, 60] },
                    { $toInt: { $substrBytes: ['$time_slot', 3, 2] } },
                  ],
                },
                endMin: {
                  $add: [
                    { $multiply: [{ $toInt: { $substrBytes: ['$time_slot', 6, 2] } }, 60] },
                    { $toInt: { $substrBytes: ['$time_slot', 9, 2] } },
                  ],
                },
              },
              in: {
                $and: [
                  { $lt: ['$$startMin', '$$endMin'] },
                  { $eq: ['$slot_minutes', { $range: ['$$startMin', '$$endMin'] }] },
                ],
              },
            },
          },
        ],
      },
    ],
  };
}

module.exports = {
  async up(db) {
    // 1. Preflight trên dữ liệu hiện có trước khi siết validator
    const badJob = await db.collection('jobs').findOne(
      { $expr: { $not: buildJobsExpr() } },
      { projection: { _id: 1 } }
    );
    if (badJob) {
      throw new Error(`Preflight v6 thất bại: phát hiện job vi phạm ràng buộc số học (_id=${badJob._id})`);
    }
    const badInterview = await db.collection('interviews').findOne(
      { status: 'SCHEDULED', $expr: { $not: buildInterviewsExpr() } },
      { projection: { _id: 1 } }
    );
    if (badInterview) {
      throw new Error(
        `Preflight v6 thất bại: phát hiện lịch SCHEDULED thiếu/lệch slot_minutes hoặc ngày chuẩn (_id=${badInterview._id})`
      );
    }

    // 2. Backfill jobs.skills_normalized (không đổi skills[] gốc hay updated_at)
    await db.collection('jobs').updateMany({}, [
      {
        $set: {
          skills_normalized: {
            $reduce: {
              input: {
                $map: {
                  input: { $ifNull: ['$skills', []] },
                  as: 's',
                  in: { $toLower: { $trim: { input: '$$s' } } },
                },
              },
              initialValue: [],
              in: {
                $cond: [
                  { $or: [{ $eq: ['$$this', ''] }, { $in: ['$$this', '$$value'] }] },
                  '$$value',
                  { $concatArrays: ['$$value', ['$$this']] },
                ],
              },
            },
          },
        },
      },
    ]);

    // 3. Tạo Multikey Index trên skills_normalized (Index #24)
    await db.collection('jobs').createIndex(
      { skills_normalized: 1, status: 1, created_at: -1 },
      { name: SKILL_NORM_INDEX }
    );

    // 4. Siết validator jobs ($jsonSchema + $expr)
    const jobsSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'jobs'));
    jobsSchema.properties.archived_at = { bsonType: ['date', 'null'] };
    jobsSchema.properties.skills_normalized = {
      bsonType: 'array',
      items: { bsonType: 'string' },
    };
    await db.command({
      collMod: 'jobs',
      validator: { $and: [{ $jsonSchema: jobsSchema }, { $expr: buildJobsExpr() }] },
      validationLevel: 'strict',
      validationAction: 'error',
    });

    // 5. Siết validator interviews ($jsonSchema + $expr cho SCHEDULED)
    const interviewsSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'interviews'));
    interviewsSchema.properties.slot_minutes = {
      bsonType: 'array',
      items: { bsonType: ['int', 'long'], minimum: 0, maximum: 1439 },
    };
    interviewsSchema.properties.legacy_slot = { bsonType: ['string', 'null'] };
    await db.command({
      collMod: 'interviews',
      validator: { $and: [{ $jsonSchema: interviewsSchema }, { $expr: buildInterviewsExpr() }] },
      validationLevel: 'strict',
      validationAction: 'error',
    });

    // 6. Bổ sung kiểu tùy chọn cho resumes & applications (tương thích 100% bản ghi cũ)
    const resumesSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'resumes'));
    resumesSchema.properties.archived_at = { bsonType: ['date', 'null'] };
    await db.command({
      collMod: 'resumes',
      validator: { $jsonSchema: resumesSchema },
      validationLevel: 'strict',
      validationAction: 'error',
    });

    const appsSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'applications'));
    appsSchema.properties.resume_snapshot = { bsonType: ['object', 'null'] };
    appsSchema.properties.resume_snapshot_source = { enum: ['SUBMITTED', 'BEFORE_EDIT', null] };
    appsSchema.properties.job_snapshot = { bsonType: ['object', 'null'] };
    await db.command({
      collMod: 'applications',
      validator: { $jsonSchema: appsSchema },
      validationLevel: 'strict',
      validationAction: 'error',
    });
  },

  async down(db) {
    // Khôi phục validator gốc v1 ($jsonSchema thuần)
    const jobsSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'jobs'));
    if (jobsSchema) {
      delete jobsSchema.properties.archived_at;
      delete jobsSchema.properties.skills_normalized;
      await db.command({
        collMod: 'jobs',
        validator: { $jsonSchema: jobsSchema },
        validationLevel: 'strict',
        validationAction: 'error',
      });
    }

    const interviewsSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'interviews'));
    if (interviewsSchema) {
      delete interviewsSchema.properties.slot_minutes;
      delete interviewsSchema.properties.legacy_slot;
      await db.command({
        collMod: 'interviews',
        validator: { $jsonSchema: interviewsSchema },
        validationLevel: 'strict',
        validationAction: 'error',
      });
    }

    const resumesSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'resumes'));
    if (resumesSchema) {
      delete resumesSchema.properties.archived_at;
      await db.command({
        collMod: 'resumes',
        validator: { $jsonSchema: resumesSchema },
        validationLevel: 'strict',
        validationAction: 'error',
      });
    }

    const appsSchema = extractBaseJsonSchema(await getCurrentValidator(db, 'applications'));
    if (appsSchema) {
      delete appsSchema.properties.resume_snapshot;
      delete appsSchema.properties.resume_snapshot_source;
      delete appsSchema.properties.job_snapshot;
      await db.command({
        collMod: 'applications',
        validator: { $jsonSchema: appsSchema },
        validationLevel: 'strict',
        validationAction: 'error',
      });
    }

    const idx = await db.collection('jobs').indexes();
    if (idx.some((i) => i.name === SKILL_NORM_INDEX)) {
      await db.collection('jobs').dropIndex(SKILL_NORM_INDEX);
    }
    await db.collection('jobs').updateMany({}, { $unset: { skills_normalized: '' } });
  },
};
