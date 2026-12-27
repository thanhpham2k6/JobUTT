# JobUTT Backend API

> **Bản cập nhật sau tuần 10** · [Hướng dẫn cài đặt và nâng cấp an toàn](../docs/DEPLOY_GUIDE.md) · [Kết quả kiểm thử và thay đổi nghiệp vụ](../docs/reports/JobUTT_KiemThu_Va_NangCap.md)

> Đầu ra Tuần 1–10 · **Node.js + Express + TypeScript + Mongoose + Zod + JWT/RBAC + Nodemailer + Swagger + `migrate-mongo` + Jest/Supertest**
> Lớp `75DCHT21` · Nhóm 1 · **GVHD: ThS. Trần Đức Thắng** · Trường Đại học Công nghệ Giao thông Vận tải (UTT)
> 28 đường dẫn, 39 thao tác HTTP, 5 migration, 23 chỉ mục, 4 view.

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (khuyến nghị Node v22 LTS — xem [`.nvmrc`](../.nvmrc); tương thích Node v26 nhờ `tsx`).
- Cụm **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).

## 2. Cấu trúc phân tầng

```text
backend/
├── docs/
│   └── openapi.yaml               # Đặc tả OpenAPI 3.0.3 cho Swagger UI (28 paths / 39 operations)
├── migrations/                    # 5 bản migration migrate-mongo (v1–v5, 23 custom indexes, 4 views):
│                                  #   v1: 7 Collection + $jsonSchema (strict) + 6 Unique/PUQ Index
│                                  #   v2: 2 Read-only Views đầu tiên (v_recruitment_funnel, v_hot_skills_stats)
│                                  #   v3: 12 Performance Indexes (Compound ESR, Multikey skills[], Text)
│                                  #   v4: Toàn vẹn dữ liệu (4 PUQ chống trùng ca từng phút, soft-delete, snapshot CV)
│                                  #   v5: 2 View bổ trợ báo cáo (v_report_jobs, v_report_interviews) & đồng bộ RBAC RO (4 views)
├── src/
│   ├── config/
│   │   ├── env.ts                 # Validate biến môi trường bằng Zod (MONGO_APP_URI, MONGO_REPORT_URI, MONGO_ADMIN_URI)
│   │   └── db.ts                  # Kết nối chính jobutt_app_rw + kết nối phụ reportConnection (jobutt_report_ro)
│   ├── controllers/               # Health controller (trả 200 ok / 503 degraded)
│   ├── middlewares/
│   │   ├── auth.middleware.ts     # authenticate (JWT + ACTIVE), authorizeRoles, requireCompanyOwnership
│   │   ├── rate-limit.middleware.ts # Giới hạn tần suất trong bộ nhớ cho /api/auth/*
│   │   ├── validate.middleware.ts # Middleware dùng chung validate body/query/params bằng Zod
│   │   └── error.middleware.ts    # Global Error Handler (ZodError, E11000, Code 121, AppError)
│   ├── models/                    # 7 Mongoose Model TypeScript + Hooks chuẩn hóa & đồng bộ company_snapshot
│   ├── modules/
│   │   ├── auth/                  # /api/auth (register + gửi mail xác nhận, verify-email, resend-verification, login, me)
│   │   ├── users/                 # /api/users (ADMIN list, detail, lock/unlock)
│   │   ├── companies/             # /api/companies (CRUD + ADMIN verify/reject + hook đồng bộ snapshot)
│   │   ├── jobs/                  # /api/jobs (CRUD + GET /search chạy $facet & Text/Compound/Multikey Index)
│   │   ├── resumes/               # /api/resumes (CV đa phiên bản của CANDIDATE)
│   │   ├── saved-jobs/            # /api/saved-jobs (lưu/bỏ lưu tin)
│   │   ├── applications/          # /api/applications (ACID #1 nộp CV, ACID #3 chốt HIRED tự đóng tin, danh sách cô lập)
│   │   ├── interviews/            # /api/interviews (ACID #2 đặt lịch chống trùng ca 4 PUQ, cập nhật COMPLETED/CANCELLED)
│   │   └── analytics/             # /api/analytics (đọc 4 Read-only Views qua reportConnection jobutt_report_ro)
│   ├── routes/                    # Gắn toàn bộ 9 module router + /health dưới /api
│   ├── scripts/
│   │   ├── run-isolated.cjs       # Điều phối kiểm thử cô lập trên container MongoDB tạm (không chạm jobutt_db gốc)
│   │   ├── seed-admin.ts          # Khởi tạo tài khoản ADMIN mặc định
│   │   ├── seed-scale.ts          # Seeding quy mô lớn (~191,001 docs, @faker-js/faker Batch Insert) & --clear
│   │   ├── verify-db-integrity.ts # Kiểm định toàn vẹn 7 bảng, $jsonSchema, 23 Indexes, 4 Views, RBAC & IXSCAN
│   │   ├── benchmark-explain.ts   # Đo .explain("executionStats") Trước/Sau đánh Index -> docs/benchmarks/
│   │   └── stress-test.ts         # Stress Test đồng thời Promise.all() (3 luồng ACID + $facet trên 40K jobs)
│   ├── services/                  # Health service
│   ├── types/                     # Express Request.user typing
│   ├── utils/                     # AppError, database-target.ts, mailer.ts, normalize.ts, pagination.ts, slot.ts, transaction.ts, workflow.ts
│   ├── app.ts                     # Express app + Swagger UI (/api/docs)
│   └── server.ts                  # Entrypoint khởi động server & graceful shutdown
├── tests/                         # 7 bộ kiểm thử tích hợp Jest + Supertest (41 test cases):
│   ├── helpers/test-context.ts    # Helper theo dõi _id & dọn sạch dữ liệu test (bảo toàn 191,001 docs)
│   ├── auth-rbac.test.ts          # Auth/JWT, Admin duyệt/khóa, cô lập company_id (403) & RBAC Lớp 2 (code 13)
│   ├── schema-validation.test.ts  # Validation 3 tầng: Zod (400), $jsonSchema strict (121) & Unique (E11000)
│   ├── search-views-hooks.test.ts # Mongoose Hooks (Đ->d, skills[], company_snapshot), $facet & 4 Views RO
│   ├── acid-transactions.test.ts  # 3 luồng ACID đồng thời Promise.all(), Rollback & giải phóng ca CANCELLED
│   ├── jobs-analytics.test.ts     # Tìm kiếm disjunctive, lọc kỹ năng IXSCAN, thống kê phễu & báo cáo
│   ├── workflow-integrity.test.ts # Toàn vẹn vòng đời đơn/lịch/tin/doanh nghiệp & các ca hồi quy
│   └── mailer.test.ts             # Kiểm thử chiến lược gửi email xác nhận (SMTP / Ethereal / dev_preview)
├── .env.example                   # Mẫu biến môi trường (MONGO_APP_URI, MONGO_REPORT_URI, MONGO_ADMIN_URI, CORS_ORIGIN)
├── .vercelignore                  # Chặn .env, tests, coverage khi deploy trực tiếp từ backend/
├── jest.config.ts                 # Cấu hình Jest + ts-jest & coverage
├── migrate-mongo-config.js        # Cấu hình migrate-mongo (dùng MONGO_ADMIN_URI)
├── package.json
├── tsconfig.json
├── tsconfig.tests.json            # Kiểm tra kiểu TypeScript cho cả src/** và tests/**
└── vercel.json                    # Cấu hình Express serverless cho Vercel
```

## 3. Cấu hình và kiểm thử

Từ `backend`, chạy `npm ci` rồi `npm run build`. Dùng `npm run test:isolated` với Docker hoặc `npm run test:fullstack` để thêm trình duyệt. Runner tự cấu hình MongoDB tạm. Xem [hướng dẫn](../docs/DEPLOY_GUIDE.md) để chuẩn bị môi trường và dữ liệu, diễn tập phục hồi, chạy migration hoặc cấu hình email.

## 4. Kiểm tra CSDL

`npm run db:verify` kiểm tra liên kết và bộ đếm thực, quyền tài khoản báo cáo và chỉ mục. Có thể tạo mốc bằng `-- --write-baseline=<file.json>` và so sánh bằng `-- --baseline=<file.json>`. Dùng `npm run benchmark:explain` để đo trên bản sao. Báo cáo được tạo trong `backups` theo mặc định.

## 5. Khởi chạy

Chạy `npm run dev` để phát triển, hoặc `npm run build` và `npm start` để chạy bản biên dịch.

## 6. Tài liệu API (Swagger UI & Postman)

- **Health Check:** `GET http://localhost:5000/api/health`
- **Swagger UI:** `GET http://localhost:5000/api/docs`
- **OpenAPI Spec JSON:** `GET http://localhost:5000/api/docs.json`
- **Postman Collection v2.1:** [`docs/postman/JobUTT.postman_collection.json`](../docs/postman/JobUTT.postman_collection.json)
