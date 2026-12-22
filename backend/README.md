# JobUTT Backend API

> Đầu ra Tuần 1–10 · **Node.js + Express + TypeScript + Mongoose + Zod + JWT/RBAC + Nodemailer + Swagger + `migrate-mongo` + Jest/Supertest**
> Lớp `75DCHT21` · Nhóm 1 · **GVHD: ThS. Trần Đức Thắng** · Trường Đại học Công nghệ Giao thông Vận tải (UTT)
> Hiện trạng: **27 paths / 38 operations** · **3 Migrations (v1–v3)** · **18 Custom Indexes** (6 Unique/PUQ + 12 Performance) · **2 Read-only Views** (`jobutt_report_ro`) · **3 luồng Multi-document ACID Transaction** · **4 Jest Suites / 14 test cases (100% PASS, 81.64% Stmts / 90.72% Funcs / 83.49% Lines)**

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (khuyến nghị Node v22 LTS — xem [`.nvmrc`](../.nvmrc); tương thích Node v26 nhờ `tsx`).
- Cụm **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).

## 2. Cấu trúc phân tầng

```text
backend/
├── docs/
│   └── openapi.yaml               # Đặc tả OpenAPI 3.0.3 cho Swagger UI (27 paths / 38 operations)
├── migrations/                    # 3 bản migration migrate-mongo:
│                                  #   v1: 7 Collection + $jsonSchema (strict) + 6 Unique/PUQ Index
│                                  #   v2: 2 Read-only Views (v_recruitment_funnel, v_hot_skills_stats)
│                                  #   v3: 12 Performance Indexes (Compound ESR, Multikey skills[], Text)
├── src/
│   ├── config/
│   │   ├── env.ts                 # Validate biến môi trường bằng Zod (MONGO_APP_URI, MONGO_REPORT_URI, MONGO_ADMIN_URI)
│   │   └── db.ts                  # Kết nối chính jobutt_app_rw + kết nối phụ reportConnection (jobutt_report_ro)
│   ├── controllers/               # Health controller
│   ├── middlewares/
│   │   ├── auth.middleware.ts     # authenticate (JWT + ACTIVE), authorizeRoles, requireCompanyOwnership
│   │   ├── validate.middleware.ts # Middleware dùng chung validate body/query/params bằng Zod
│   │   └── error.middleware.ts    # Global Error Handler (ZodError, E11000, Code 121, AppError)
│   ├── models/                    # 7 Mongoose Model TypeScript + Hooks chuẩn hóa & đồng bộ company_snapshot
│   ├── modules/
│   │   ├── auth/                  # /api/auth (register + gửi mail xác nhận, verify-email, resend-verification, login, me)
│   │   ├── users/                 # /api/users (ADMIN list, detail, lock/unlock)
│   │   ├── companies/             # /api/companies (CRUD + ADMIN verify + hook đồng bộ snapshot)
│   │   ├── jobs/                  # /api/jobs (CRUD + GET /search chạy $facet & Text/Compound/Multikey Index)
│   │   ├── resumes/               # /api/resumes (CV đa phiên bản của CANDIDATE)
│   │   ├── saved-jobs/            # /api/saved-jobs (lưu/bỏ lưu tin)
│   │   ├── applications/          # /api/applications (ACID #1 nộp CV, ACID #3 chốt HIRED tự đóng tin, danh sách cô lập)
│   │   ├── interviews/            # /api/interviews (ACID #2 đặt lịch chống trùng ca 2 PUQ, cập nhật COMPLETED/CANCELLED)
│   │   └── analytics/             # /api/analytics (đọc 2 Read-only Views qua reportConnection jobutt_report_ro)
│   ├── routes/                    # Gắn toàn bộ 9 module router + /health dưới /api
│   ├── scripts/
│   │   ├── seed-admin.ts          # Khởi tạo tài khoản ADMIN mặc định
│   │   ├── seed-scale.ts          # Seeding quy mô lớn (~191,001 docs, @faker-js/faker Batch Insert) & --clear
│   │   ├── verify-db-integrity.ts # Kiểm định toàn vẹn 7 bảng, $jsonSchema, 18 Indexes, 2 Views, RBAC & IXSCAN
│   │   ├── benchmark-explain.ts   # Đo .explain("executionStats") Trước/Sau đánh Index -> docs/benchmarks/
│   │   └── stress-test.ts         # Stress Test đồng thời Promise.all() (3 luồng ACID + $facet trên 40K jobs)
│   ├── services/                  # Health service
│   ├── types/                     # Express Request.user typing
│   ├── utils/                     # AppError, mailer.ts (Nodemailer), normalizeVietnamese/normalizeSkills, pagination, transaction.ts (ACID rs0)
│   ├── app.ts                     # Express app + Swagger UI (/api/docs)
│   └── server.ts                  # Entrypoint khởi động server & graceful shutdown
├── tests/
│   ├── helpers/test-context.ts    # Helper theo dõi _id & dọn sạch dữ liệu test (bảo toàn 191,001 docs)
│   ├── auth-rbac.test.ts          # Auth/JWT, Admin duyệt/khóa, cô lập company_id (403) & RBAC Lớp 2 (code 13)
│   ├── schema-validation.test.ts  # Validation 3 tầng: Zod (400), $jsonSchema strict (121) & Unique (E11000)
│   ├── search-views-hooks.test.ts # Mongoose Hooks (Đ->d, skills[], company_snapshot), $facet & 2 Views RO
│   └── acid-transactions.test.ts  # 3 luồng ACID đồng thời Promise.all(), Rollback & giải phóng ca CANCELLED
├── .env.example                   # Mẫu biến môi trường (MONGO_APP_URI, MONGO_REPORT_URI, MONGO_ADMIN_URI, CORS_ORIGIN)
├── jest.config.ts                 # Cấu hình Jest + ts-jest & coverage
├── migrate-mongo-config.js        # Cấu hình migrate-mongo (dùng MONGO_ADMIN_URI)
├── package.json
└── tsconfig.json
```

## 3. Cài đặt & Cấu hình

Chạy từ thư mục `backend/`:

```bash
cd backend
npm install
cp .env.example .env
```

> [!NOTE]
> - Ứng dụng Express kết nối chính bằng `MONGO_APP_URI` (tài khoản `jobutt_app_rw` — quyền `readWrite` trên `jobutt_db`, tuyệt đối không dùng `root`).
> - Module `/api/analytics` dùng kết nối phụ chỉ đọc `MONGO_REPORT_URI` (`reportConnection` với tài khoản `jobutt_report_ro` — custom role `readJobuttViewsOnly`, chỉ được `find` trên 2 Views `v_recruitment_funnel` & `v_hot_skills_stats`, bị chặn mọi thao tác ghi và đọc trực tiếp bảng gốc).
> - `migrate-mongo` kết nối bằng `MONGO_ADMIN_URI` để có quyền tạo Collection, gắn `$jsonSchema`, tạo Views và đánh Index.

## 4. Chạy Migration, Seeding, Benchmark & Stress Test

```bash
# Áp dụng đủ 3 migration: v1 (7 bảng + $jsonSchema + 6 UQ/PUQ), v2 (2 Views), v3 (12 Performance Indexes)
npm run migrate:up

# Kiểm tra trạng thái migration
npm run migrate:status

# Rollback migration gần nhất
npm run migrate:down

# Khởi tạo tài khoản ADMIN mặc định (admin@jobutt.edu.vn / Admin@123456)
npm run seed:admin

# Seeding dữ liệu quy mô lớn (~191,000 bản ghi bằng Batch Insert, giữ nguyên ADMIN)
npm run seed:scale

# Dọn sạch dữ liệu seed (giữ nguyên tài khoản ADMIN)
npm run seed:clear

# Kiểm định toàn vẹn CSDL (191,001 docs, 7 $jsonSchema, 18 Indexes, 2 Views, RBAC & IXSCAN)
npm run db:verify

# Chạy Benchmark .explain("executionStats") Trước/Sau đánh Index
npm run benchmark:explain

# Chạy bộ kiểm thử tự động tích hợp (Jest + Supertest, bảo toàn nguyên vẹn 191,001 docs)
npm test

# Chạy kiểm thử kèm báo cáo độ phủ mã nguồn (Coverage)
npm run test:coverage

# Chạy Stress Test đồng thời Promise.all() (3 luồng ACID + $facet trên 40K jobs)
npm run test:stress
```

## 5. Kiểm tra kiểu, Build & Khởi chạy Server

```bash
# Kiểm tra TypeScript (0 lỗi)
npm run typecheck

# Biên dịch sang dist/
npm run build

# Chạy chế độ phát triển (tsx watch)
npm run dev
```

## 6. Tài liệu API (Swagger UI & Postman)

- **Health Check:** `GET http://localhost:5000/api/health`
- **Swagger UI:** `GET http://localhost:5000/api/docs`
- **OpenAPI Spec JSON:** `GET http://localhost:5000/api/docs.json`
- **Postman Collection v2.1:** [`docs/postman/JobUTT.postman_collection.json`](../docs/postman/JobUTT.postman_collection.json)
