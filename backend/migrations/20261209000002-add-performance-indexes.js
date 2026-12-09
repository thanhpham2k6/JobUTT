// =========================================================
// Migration v3: Khởi tạo 3 nhóm Index Hiệu năng cho JobUTT
//  - Nhóm 1: Compound Indexes (chuẩn ESR: Equality -> Sort -> Range)
//  - Nhóm 2: Multikey Indexes (trên trường mảng skills[] của jobs & resumes)
//  - Nhóm 3: Text Index (tìm kiếm toàn văn tiếng Việt không dấu & có dấu trên jobs)
// =========================================================

const PERFORMANCE_INDEXES = [
  // ---------------------------------------------------------
  // NHÓM 1: COMPOUND INDEXES (chuẩn ESR)
  // ---------------------------------------------------------
  {
    collection: 'jobs',
    key: { status: 1, 'company_snapshot.city': 1, work_mode: 1, created_at: -1 },
    options: { name: 'idx_jobs_status_snapshot_city_mode_created' },
  },
  {
    collection: 'jobs',
    key: { status: 1, 'location.city': 1, work_mode: 1, created_at: -1 },
    options: { name: 'idx_jobs_status_location_city_mode_created' },
  },
  {
    collection: 'jobs',
    key: { 'company_snapshot.company_id': 1, status: 1, created_at: -1 },
    options: { name: 'idx_jobs_company_status_created' },
  },
  {
    collection: 'applications',
    key: { company_id: 1, status: 1, created_at: -1 },
    options: { name: 'idx_applications_company_status_created' },
  },
  {
    collection: 'applications',
    key: { candidate_id: 1, created_at: -1 },
    options: { name: 'idx_applications_candidate_created' },
  },
  {
    collection: 'applications',
    key: { job_id: 1, status: 1 },
    options: { name: 'idx_applications_job_status' },
  },
  {
    collection: 'interviews',
    key: { company_id: 1, status: 1, interview_date: 1, time_slot: 1 },
    options: { name: 'idx_interviews_company_status_date' },
  },
  {
    collection: 'interviews',
    key: { candidate_id: 1, interview_date: 1, time_slot: 1 },
    options: { name: 'idx_interviews_candidate_date' },
  },
  {
    collection: 'resumes',
    key: { candidate_id: 1, is_default: -1, created_at: -1 },
    options: { name: 'idx_resumes_candidate_default' },
  },

  // ---------------------------------------------------------
  // NHÓM 2: MULTIKEY INDEXES (trên trường mảng skills[])
  // ---------------------------------------------------------
  {
    collection: 'jobs',
    key: { skills: 1, status: 1, created_at: -1 },
    options: { name: 'idx_jobs_skills_status_created' },
  },
  {
    collection: 'resumes',
    key: { skills: 1, created_at: -1 },
    options: { name: 'idx_resumes_skills_created' },
  },

  // ---------------------------------------------------------
  // NHÓM 3: TEXT INDEX (tìm kiếm toàn văn tiếng Việt không dấu & có dấu)
  // ---------------------------------------------------------
  {
    collection: 'jobs',
    key: { search_normalized: 'text', title: 'text' },
    options: {
      name: 'idx_jobs_text_search',
      weights: { title: 10, search_normalized: 5 },
      default_language: 'none',
    },
  },
];

module.exports = {
  async up(db) {
    for (const spec of PERFORMANCE_INDEXES) {
      await db.collection(spec.collection).createIndex(spec.key, spec.options);
    }
  },

  async down(db) {
    for (const spec of [...PERFORMANCE_INDEXES].reverse()) {
      const col = db.collection(spec.collection);
      const existing = await col.indexes();
      const exists = existing.some((idx) => idx.name === spec.options.name);
      if (exists) {
        await col.dropIndex(spec.options.name);
      }
    }
  },
};
