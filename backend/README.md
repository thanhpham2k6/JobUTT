# JobUTT Backend API

> Đầu ra Tuần 3–4 · **Node.js + Express + TypeScript + Mongoose + Zod + JWT/RBAC + Swagger + `migrate-mongo`**

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (khuyến nghị Node v22 LTS — xem [`.nvmrc`](../.nvmrc); tương thích Node v26 nhờ `tsx`).
- Cụm **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).

## 2. Cấu trúc phân tầng

```text
backend/
├── docs/
│   └── openapi.yaml               # Đặc tả OpenAPI 3.0 cho Swagger UI
├── migrations/                    # Các bản migration migrate-mongo (v1: 7 collections + $jsonSchema + Index)
├── src/
│   ├── config/
│   │   ├── env.ts                 # Validate biến môi trường bằng Zod
│   │   └── db.ts                  # Kết nối Mongoose bằng jobutt_app_rw (tắt autoCreate/autoIndex)
│   ├── controllers/               # Health controller
│   ├── middlewares/
│   │   ├── auth.middleware.ts     # authenticate (JWT), authorizeRoles, requireCompanyOwnership
│   │   ├── validate.middleware.ts # Middleware dùng chung validate body/query/params bằng Zod
│   │   └── error.middleware.ts    # Global Error Handler (ZodError, E11000, Code 121, AppError)
│   ├── models/                    # 7 Mongoose Model TypeScript khớp 100% snake_case
│   ├── modules/
│   │   ├── auth/                  # /api/auth (register, login, me)
│   │   ├── users/                 # /api/users (ADMIN list, detail, lock/unlock)
│   │   ├── companies/             # /api/companies (CRUD + ADMIN verify)
│   │   ├── jobs/                  # /api/jobs (CRUD + company_snapshot + search_normalized)
│   │   ├── resumes/               # /api/resumes (CV đa phiên bản của CANDIDATE)
│   │   ├── saved-jobs/            # /api/saved-jobs (lưu/bỏ lưu tin)
│   │   └── applications/          # /api/applications (danh sách & chi tiết có cô lập)
│   ├── routes/                    # Gắn toàn bộ router dưới /api
│   ├── scripts/
│   │   └── seed-admin.ts          # Khởi tạo tài khoản ADMIN mặc định
│   ├── services/                  # Health service
│   ├── types/                     # Express Request.user typing
│   ├── utils/                     # AppError, normalizeVietnamese, pagination
│   ├── app.ts                     # Express app + Swagger UI (/api/docs)
│   └── server.ts                  # Entrypoint khởi động server & graceful shutdown
├── .env.example                   # Mẫu biến môi trường (commit lên Git)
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
> - Ứng dụng Express kết nối bằng `MONGO_APP_URI` (tài khoản `jobutt_app_rw` — quyền `readWrite` trên `jobutt_db`, tuyệt đối không dùng `root`).
> - `migrate-mongo` kết nối bằng `MONGO_ADMIN_URI` để có quyền tạo Collection, gắn `$jsonSchema` và đánh Index.

## 4. Chạy Migration & Khởi tạo ADMIN

```bash
# Áp dụng migration tạo 7 Collection + $jsonSchema (strict) + Unique / Partial Unique Index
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

# Chạy Benchmark .explain("executionStats") Trước/Sau đánh Index
npm run benchmark:explain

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
