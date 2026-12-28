# JobUTT Backend API

> **Bản cập nhật sau tuần 10** · [Hướng dẫn cài đặt và nâng cấp an toàn](../docs/DEPLOY_GUIDE.md) · [Kết quả kiểm thử và thay đổi nghiệp vụ](../docs/reports/JobUTT_KiemThu_Va_NangCap.md)

> Đầu ra Tuần 1–10 · **Node.js + Express + TypeScript + Mongoose + Zod + JWT/RBAC + Nodemailer + Swagger + `migrate-mongo` + Jest/Supertest**
> Lớp `75DCHT21` · Nhóm 1 · **GVHD: ThS. Trần Đức Thắng** · Trường Đại học Công nghệ Giao thông Vận tải (UTT)
> 28 đường dẫn, 39 thao tác HTTP, 6 migration (`v1–v6`), 24 chỉ mục tự tạo, 4 view.

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (khuyến nghị Node v22 LTS — xem [`.nvmrc`](../.nvmrc); tương thích Node v26 nhờ `tsx`).
- Cụm **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).

## 2. Cấu trúc phân tầng

```text
backend/
├── docs/
│   └── openapi.yaml               # Đặc tả OpenAPI 3.0.3 cho Swagger UI (28 paths / 39 operations)
├── migrations/                    # 6 bản migration migrate-mongo (v1–v6, 24 custom indexes, 4 views):
│                                  #   v1: 7 Collection + $jsonSchema (strict) + 6 Unique/PUQ Index
│                                  #   v2: 2 Read-only Views đầu tiên (v_recruitment_funnel, v_hot_skills_stats)
│                                  #   v3: 12 Performance Indexes (Compound ESR, Multikey skills[], Text)
│                                  #   v4: Toàn vẹn dữ liệu (2 chỉ mục duy nhất theo phút, 1 theo CV mặc định và 1 tra lịch theo đơn)
│                                  #   v5: 2 View bổ trợ báo cáo (v_report_jobs, v_report_interviews) & đồng bộ RBAC RO (4 views)
│                                  #   v6: Validator $expr cho interviews (slot_minutes) & jobs (số học liên trường), backfill skills_normalized + index #24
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
│   │   ├── applications/          # /api/applications (workflow.ts quản lý chuyển trạng thái đơn)
│   │   ├── interviews/            # /api/interviews (slot.ts chuẩn hóa ca và tính các phút giữ chỗ)
│   │   └── analytics/             # /api/analytics (đọc 4 Read-only Views qua reportConnection jobutt_report_ro)
│   ├── routes/                    # Gắn toàn bộ 9 module router + /health dưới /api
│   ├── scripts/
│   │   ├── database-target.ts     # Kiểm tra đích MongoDB trước khi seed và kiểm thử
│   │   ├── seed-admin.ts          # Khởi tạo tài khoản ADMIN mặc định
│   │   ├── seed-scale.ts          # Seeding quy mô lớn (~191,001 docs, @faker-js/faker Batch Insert) & --clear
│   │   ├── preflight-v6.ts        # Kiểm tra dữ liệu lịch sử chỉ đọc trước khi áp dụng migration v6
│   │   ├── verify-db-integrity.ts # Kiểm định toàn vẹn 7 bảng, $jsonSchema/$expr, 24 Indexes, 4 Views, RBAC & IXSCAN
│   │   ├── benchmark-explain.ts   # Đo .explain("executionStats") trên bản sao, mặc định lưu ở backups/
│   │   └── stress-test.ts         # Stress Test đồng thời Promise.all() (3 luồng ACID + $facet trên 40K jobs)
│   ├── services/                  # Health service
│   ├── types/                     # Express Request.user typing
│   ├── utils/                     # Lỗi API, email, chuẩn hóa, phân trang và giao dịch
│   ├── app.ts                     # Express app + Swagger UI (/api/docs)
│   └── server.ts                  # Entrypoint khởi động server & graceful shutdown
├── tests/                         # Jest và Supertest
│   ├── run-isolated.cjs           # Điều phối MongoDB tạm và Playwright tích hợp
│   ├── helpers/isolated-env.ts    # Giới hạn Jest vào CSDL kiểm thử cục bộ
│   ├── helpers/test-context.ts    # Helper theo dõi _id & dọn sạch dữ liệu test (bảo toàn 191,001 docs)
│   ├── auth-rbac.test.ts          # Auth/JWT, Admin duyệt/khóa, cô lập company_id (403) & RBAC Lớp 2 (code 13)
│   ├── schema-validation.test.ts  # Validation 3 tầng: Zod (400), $jsonSchema strict (121) & Unique (E11000)
│   ├── search-views-hooks.test.ts # Mongoose Hooks (Đ->d, skills[], company_snapshot), $facet & 4 Views RO
│   ├── acid-transactions.test.ts  # 3 luồng ACID đồng thời Promise.all(), Rollback & giải phóng ca CANCELLED
│   ├── jobs-analytics.test.ts     # Tìm kiếm disjunctive, lọc kỹ năng IXSCAN, thống kê phễu & báo cáo
│   ├── workflow-integrity.test.ts # Toàn vẹn vòng đời đơn/lịch/tin/doanh nghiệp & các ca hồi quy
│   └── migration-integrity.test.ts # Kiểm tra chuyển đổi dữ liệu lịch cũ và xung đột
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
