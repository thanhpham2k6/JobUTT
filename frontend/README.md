# JobUTT Web Frontend

> **React 18 + Vite + TypeScript + Tailwind CSS + Axios** — Giao diện Web tiếng Việt minh họa trực quan toàn bộ nghiệp vụ và tính năng chuyên sâu MongoDB 7.0 của đồ án **JobUTT** (Nhóm 1, UTT).

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (xem [`.nvmrc`](../.nvmrc)).
- **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).
- **Backend API** đang chạy tại `http://localhost:5000` (xem [`backend/README.md`](../backend/README.md)).

## 2. Cấu trúc thư mục

```text
frontend/
├── src/
│   ├── api/
│   │   ├── axiosClient.ts          # Axios client + JWT Bearer interceptor + chuẩn hóa lỗi HTTP (400/401/403/409)
│   │   └── services.ts             # Toàn bộ hàm gọi REST API khớp 100% snake_case với Backend
│   ├── components/
│   │   ├── Navbar.tsx              # Thanh điều hướng động theo vai trò (CANDIDATE / HR / ADMIN)
│   │   ├── PaginationBar.tsx       # Phân trang chuẩn hóa
│   │   └── ProtectedRoute.tsx      # Bảo vệ route theo vai trò RBAC
│   ├── context/
│   │   ├── AuthContext.tsx         # Quản lý phiên JWT, /api/auth/me, login/register/logout
│   │   └── ToastContext.tsx        # Toast hiển thị rõ mã HTTP & mã lỗi CSDL (E11000, 403, 409...)
│   ├── pages/
│   │   ├── HomeSearchPage.tsx      # Tìm việc tiếng Việt + Sidebar Faceted Search ($facet 4 nhánh)
│   │   ├── JobDetailPage.tsx       # Chi tiết tin, company_snapshot, thanh chỉ tiêu, Lưu tin & Nộp CV ACID
│   │   ├── LoginPage.tsx           # Đăng nhập + gợi ý tài khoản demo nhanh (ADMIN / HR / CANDIDATE)
│   │   ├── RegisterPage.tsx        # Đăng ký tài khoản CANDIDATE / HR
│   │   ├── AnalyticsPage.tsx       # Biểu đồ phễu & Top kỹ năng từ 2 Read-only Views (jobutt_report_ro)
│   │   ├── AdminPage.tsx           # Duyệt doanh nghiệp (VERIFIED/REJECTED) & Khóa/Mở tài khoản
│   │   ├── candidate/              # Resumes đa phiên bản, Saved Jobs, Applications timeline, Interviews
│   │   └── hr/                     # Hồ sơ công ty (snapshot hook), Jobs, Applications (ACID), Interviews (PUQ)
│   ├── types/api.ts                # Kiểu TypeScript khớp 100% schema Backend
│   ├── utils/format.ts             # Định dạng tiền VND, ngày tiếng Việt, badge trạng thái
│   ├── App.tsx                     # Cấu hình React Router
│   ├── index.css                   # Tailwind CSS + utility classes tông Navy/Teal
│   └── main.tsx                    # Entrypoint React
├── .env.example                    # Mẫu biến môi trường (VITE_API_BASE_URL=/api)
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
└── vite.config.ts                  # Proxy /api -> http://localhost:5000
```

## 3. Cài đặt & Cấu hình

Chạy từ thư mục `frontend/`:

```bash
cd frontend
npm install
cp .env.example .env
```

Mặc định `VITE_API_BASE_URL=/api` đi qua **Vite dev proxy** (`/api` → `http://localhost:5000`), tránh hoàn toàn lỗi CORS khi phát triển cục bộ. Có thể đặt `VITE_API_BASE_URL=http://localhost:5000/api` nếu gọi trực tiếp Backend (Backend đã mở CORS cho `http://localhost:5173`).

## 4. Lệnh chạy & Kiểm tra

```bash
# Kiểm tra kiểu TypeScript (0 lỗi)
npx tsc --noEmit

# Build bản production vào dist/
npm run build

# Chạy máy chủ phát triển tại http://localhost:5173
npm run dev
```

## 5. Tài khoản Demo nhanh (trên dữ liệu 191,001 bản ghi)

| Vai trò | Email | Mật khẩu | Chức năng kiểm chứng nổi bật |
| --- | --- | --- | --- |
| `ADMIN` | `admin@jobutt.edu.vn` | `Admin@123456` | Duyệt doanh nghiệp (`VERIFIED`/`REJECTED`), Khóa tài khoản (`LOCKED`), xem toàn bộ Views (`/analytics`) |
| `HR` (`ACTIVE`) | `hr2@jobutt-seed.vn` | `SeedPass@123` | Sửa công ty đồng bộ `company_snapshot`, 48 tin tuyển dụng, 76 đơn, đặt lịch PV (`409` trùng ca), chốt `HIRED` |
| `CANDIDATE` (`ACTIVE`) | `candidate2@jobutt-seed.vn` | `SeedPass@123` | Tìm việc `$facet`, 2 phiên bản CV, lưu tin, nộp CV ACID & xem timeline `status_history[]` |
| `HR` (`LOCKED`) | `hr1@jobutt-seed.vn` | `SeedPass@123` | Kiểm chứng chặn tài khoản bị khóa trả `HTTP 403 ACCOUNT_LOCKED` |
