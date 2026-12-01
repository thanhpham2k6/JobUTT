// =========================================================
// Migration v1: Khởi tạo 7 Collection JobUTT kèm $jsonSchema
// (validationLevel: "strict", validationAction: "error")
// và toàn bộ Unique / Partial Unique Index.
// =========================================================

const COLLECTIONS = [
  {
    name: 'users',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['email', 'password_hash', 'full_name', 'role', 'status'],
        properties: {
          email: { bsonType: 'string', minLength: 3 },
          password_hash: { bsonType: 'string', minLength: 1 },
          full_name: { bsonType: 'string', minLength: 1 },
          role: { enum: ['CANDIDATE', 'HR', 'ADMIN'] },
          status: { enum: ['ACTIVE', 'LOCKED'] },
          company_id: { bsonType: ['objectId', 'null'] },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      {
        key: { email: 1 },
        options: { unique: true, name: 'uq_users_email' },
      },
    ],
  },
  {
    name: 'companies',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['tax_code', 'name', 'verified_status'],
        properties: {
          tax_code: { bsonType: 'string', minLength: 1 },
          name: { bsonType: 'string', minLength: 1 },
          logo_url: { bsonType: 'string' },
          size: { bsonType: 'string' },
          address: { bsonType: 'string' },
          city: { bsonType: 'string' },
          description: { bsonType: 'string' },
          verified_status: { enum: ['PENDING', 'VERIFIED', 'REJECTED'] },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      {
        key: { tax_code: 1 },
        options: { unique: true, name: 'uq_companies_tax_code' },
      },
    ],
  },
  {
    name: 'jobs',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: [
          'title',
          'company_snapshot',
          'skills',
          'salary_range',
          'location',
          'work_mode',
          'hiring_quota',
          'max_applications',
          'applied_count',
          'hired_count',
          'deadline',
          'status',
          'created_by',
        ],
        properties: {
          title: { bsonType: 'string', minLength: 1 },
          description: { bsonType: 'string' },
          search_normalized: { bsonType: 'string' },
          company_snapshot: {
            bsonType: 'object',
            required: ['company_id', 'name'],
            properties: {
              company_id: { bsonType: 'objectId' },
              name: { bsonType: 'string', minLength: 1 },
              logo_url: { bsonType: 'string' },
              city: { bsonType: 'string' },
            },
          },
          skills: {
            bsonType: 'array',
            items: { bsonType: 'string' },
          },
          salary_range: {
            bsonType: 'object',
            required: ['min', 'max', 'currency'],
            properties: {
              min: { bsonType: ['int', 'double', 'long'], minimum: 0 },
              max: { bsonType: ['int', 'double', 'long'], minimum: 0 },
              currency: { bsonType: 'string', minLength: 1 },
            },
          },
          location: {
            bsonType: 'object',
            required: ['city'],
            properties: {
              city: { bsonType: 'string', minLength: 1 },
              address: { bsonType: 'string' },
            },
          },
          work_mode: { enum: ['ONSITE', 'HYBRID', 'REMOTE'] },
          hiring_quota: { bsonType: ['int', 'long'], minimum: 1 },
          max_applications: { bsonType: ['int', 'long'], minimum: 1 },
          applied_count: { bsonType: ['int', 'long'], minimum: 0 },
          hired_count: { bsonType: ['int', 'long'], minimum: 0 },
          deadline: { bsonType: 'date' },
          status: { enum: ['DRAFT', 'OPEN', 'CLOSED', 'EXPIRED'] },
          created_by: { bsonType: 'objectId' },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
    indexes: [],
  },
  {
    name: 'resumes',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['candidate_id', 'title', 'skills', 'experiences', 'educations'],
        properties: {
          candidate_id: { bsonType: 'objectId' },
          title: { bsonType: 'string', minLength: 1 },
          summary: { bsonType: 'string' },
          search_normalized: { bsonType: 'string' },
          skills: {
            bsonType: 'array',
            items: { bsonType: 'string' },
          },
          experiences: {
            bsonType: 'array',
            items: {
              bsonType: 'object',
              required: ['company', 'position', 'from'],
              properties: {
                company: { bsonType: 'string' },
                position: { bsonType: 'string' },
                from: { bsonType: 'date' },
                to: { bsonType: ['date', 'null'] },
                description: { bsonType: 'string' },
              },
            },
          },
          educations: {
            bsonType: 'array',
            items: {
              bsonType: 'object',
              required: ['school', 'major', 'from'],
              properties: {
                school: { bsonType: 'string' },
                major: { bsonType: 'string' },
                from: { bsonType: 'date' },
                to: { bsonType: ['date', 'null'] },
                gpa: { bsonType: ['int', 'double', 'long', 'null'], minimum: 0 },
              },
            },
          },
          is_default: { bsonType: 'bool' },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
    indexes: [],
  },
  {
    name: 'applications',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['candidate_id', 'job_id', 'resume_id', 'company_id', 'status', 'status_history'],
        properties: {
          candidate_id: { bsonType: 'objectId' },
          job_id: { bsonType: 'objectId' },
          resume_id: { bsonType: 'objectId' },
          company_id: { bsonType: 'objectId' },
          cover_letter: { bsonType: 'string' },
          status: {
            enum: ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN'],
          },
          status_history: {
            bsonType: 'array',
            items: {
              bsonType: 'object',
              required: ['status', 'changed_by', 'changed_at'],
              properties: {
                status: {
                  enum: ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN'],
                },
                changed_by: { bsonType: 'objectId' },
                note: { bsonType: 'string' },
                changed_at: { bsonType: 'date' },
              },
            },
          },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      {
        key: { candidate_id: 1, job_id: 1 },
        options: { unique: true, name: 'uq_applications_candidate_job' },
      },
    ],
  },
  {
    name: 'interviews',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: [
          'application_id',
          'job_id',
          'company_id',
          'interviewer_id',
          'candidate_id',
          'interview_date',
          'time_slot',
          'mode',
          'status',
        ],
        properties: {
          application_id: { bsonType: 'objectId' },
          job_id: { bsonType: 'objectId' },
          company_id: { bsonType: 'objectId' },
          interviewer_id: { bsonType: 'objectId' },
          candidate_id: { bsonType: 'objectId' },
          interview_date: { bsonType: 'date' },
          time_slot: { bsonType: 'string', minLength: 1 },
          mode: { enum: ['ONLINE', 'OFFLINE'] },
          location_or_link: { bsonType: 'string' },
          result: { enum: ['PENDING', 'PASS', 'FAIL'] },
          notes: { bsonType: 'string' },
          status: { enum: ['SCHEDULED', 'COMPLETED', 'CANCELLED'] },
          created_at: { bsonType: 'date' },
          updated_at: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      {
        key: { interviewer_id: 1, interview_date: 1, time_slot: 1 },
        options: {
          unique: true,
          partialFilterExpression: { status: 'SCHEDULED' },
          name: 'puq_interviews_interviewer_slot',
        },
      },
      {
        key: { candidate_id: 1, interview_date: 1, time_slot: 1 },
        options: {
          unique: true,
          partialFilterExpression: { status: 'SCHEDULED' },
          name: 'puq_interviews_candidate_slot',
        },
      },
    ],
  },
  {
    name: 'saved_jobs',
    validator: {
      $jsonSchema: {
        bsonType: 'object',
        required: ['candidate_id', 'job_id'],
        properties: {
          candidate_id: { bsonType: 'objectId' },
          job_id: { bsonType: 'objectId' },
          created_at: { bsonType: 'date' },
        },
      },
    },
    indexes: [
      {
        key: { candidate_id: 1, job_id: 1 },
        options: { unique: true, name: 'uq_saved_jobs_candidate_job' },
      },
    ],
  },
];

async function collectionExists(db, name) {
  const existing = await db.listCollections({ name }, { nameOnly: true }).toArray();
  return existing.length > 0;
}

module.exports = {
  async up(db) {
    for (const col of COLLECTIONS) {
      const exists = await collectionExists(db, col.name);
      if (!exists) {
        await db.createCollection(col.name, {
          validator: col.validator,
          validationLevel: 'strict',
          validationAction: 'error',
        });
      } else {
        await db.command({
          collMod: col.name,
          validator: col.validator,
          validationLevel: 'strict',
          validationAction: 'error',
        });
      }

      for (const idx of col.indexes) {
        await db.collection(col.name).createIndex(idx.key, idx.options);
      }
    }
  },

  async down(db) {
    const dropOrder = [
      'saved_jobs',
      'interviews',
      'applications',
      'resumes',
      'jobs',
      'companies',
      'users',
    ];

    for (const name of dropOrder) {
      const exists = await collectionExists(db, name);
      if (exists) {
        await db.collection(name).drop();
      }
    }
  },
};
