// =========================================================
// JobUTT — Khởi tạo tài khoản kỹ thuật tầng CSDL (RBAC lớp 2)
// Chạy tự động MỘT LẦN bởi docker-entrypoint khi volume /data/db còn trống,
// dưới quyền root (MONGO_INITDB_ROOT_USERNAME).
// =========================================================

const DB_NAME = 'jobutt_db';
const appDb = db.getSiblingDB(DB_NAME);

// ---------- 1. Tài khoản ứng dụng: đọc/ghi toàn bộ jobutt_db ----------
if (!appDb.getUser('jobutt_app_rw')) {
  appDb.createUser({
    user: 'jobutt_app_rw',
    pwd: 'AppPassword123',
    roles: [{ role: 'readWrite', db: DB_NAME }],
  });
  print('[init-users] Created user jobutt_app_rw (readWrite on jobutt_db)');
}

// ---------- 2. Custom role: chỉ được find trên 2 View thống kê ----------
if (!appDb.getRole('readJobuttViewsOnly')) {
  appDb.createRole({
    role: 'readJobuttViewsOnly',
    privileges: [
      {
        resource: { db: DB_NAME, collection: 'v_recruitment_funnel' },
        actions: ['find'],
      },
      {
        resource: { db: DB_NAME, collection: 'v_hot_skills_stats' },
        actions: ['find'],
      },
    ],
    roles: [],
  });
  print('[init-users] Created role readJobuttViewsOnly (find on 2 views)');
}

// ---------- 3. Tài khoản báo cáo: chỉ đọc 2 View, không ghi, không đọc bảng gốc ----------
if (!appDb.getUser('jobutt_report_ro')) {
  appDb.createUser({
    user: 'jobutt_report_ro',
    pwd: 'ReportPassword123',
    roles: [{ role: 'readJobuttViewsOnly', db: DB_NAME }],
  });
  print('[init-users] Created user jobutt_report_ro (readJobuttViewsOnly)');
}
