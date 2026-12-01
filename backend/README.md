# JobUTT Backend API

> Đầu ra Tuần 3 · **Node.js + Express + TypeScript + Mongoose + Zod + `migrate-mongo`**

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (khuyến nghị Node v22 LTS — xem [`.nvmrc`](../.nvmrc); tương thích Node v26 nhờ `tsx`).
- Cụm **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).

## 2. Cấu trúc phân tầng

```text
backend/
├── migrations/                    # Các bản migration migrate-mongo (v1: 7 collections + $jsonSchema + Index)
├── src/
│   ├── config/
│   │   ├── env.ts                 # Validate biến môi trường bằng Zod
│   │   └── db.ts                  # Kết nối Mongoose bằng jobutt_app_rw (tắt autoCreate/autoIndex)
│   ├── controllers/               # Tiếp nhận request, gọi service, trả response
│   ├── middlewares/
│   │   ├── validate.middleware.ts # Middleware dùng chung validate body/query/params bằng Zod
│   │   └── error.middleware.ts    # Global Error Handler (ZodError, E11000, Code 121, AppError)
│   ├── models/                    # 7 Mongoose Model TypeScript khớp 100% snake_case
│   ├── routes/                    # Khai báo router (GET /api/health)
│   ├── services/                  # Tầng nghiệp vụ
│   ├── utils/
│   │   ├── app-error.ts           # Custom AppError
│   │   └── normalize.ts           # normalizeVietnamese() cho search_normalized
│   ├── app.ts                     # Cấu hình Express app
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

## 4. Chạy Migration (`migrate-mongo`)

```bash
# Áp dụng migration tạo 7 Collection + $jsonSchema (strict) + Unique / Partial Unique Index
npm run migrate:up

# Kiểm tra trạng thái migration
npm run migrate:status

# Rollback migration gần nhất
npm run migrate:down
```

## 5. Kiểm tra kiểu & Khởi chạy Server

```bash
# Kiểm tra TypeScript (0 lỗi)
npm run typecheck

# Biên dịch sang dist/
npm run build

# Chạy chế độ phát triển (tsx watch)
npm run dev
```

Kiểm tra sức khỏe server & kết nối Replica Set:

```bash
curl http://localhost:5000/api/health
```

Kết quả mong đợi (`200 OK`):

```json
{
  "status": "ok",
  "database": "connected",
  "replicaSet": "rs0"
}
```
