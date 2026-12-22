# JobUTT Web Frontend

> **React 18 + Vite + TypeScript + Tailwind CSS + Axios** — Giao diện Web tiếng Việt mang nhận diện **Trường Đại học Công nghệ Giao thông Vận tải (UTT)** của đồ án **JobUTT** (Đề tài 3 · Nhóm 1 · Lớp `75DCHT21` · **GVHD: ThS. Trần Đức Thắng**).

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (xem [`.nvmrc`](../.nvmrc)).
- **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).
- **Backend API** đang chạy tại `http://localhost:5000` (xem [`backend/README.md`](../backend/README.md)).

## 2. Cấu trúc thư mục

```text
frontend/
├── public/
│   ├── jobutt-logo.png             # Logo độc bản JobUTT cách điệu từ 3 chữ UTT (256x256 PNG)
│   ├── favicon.png                 # Biểu tượng tab trình duyệt (64x64 PNG)
│   ├── logos/                      # Bộ 7 ảnh logo doanh nghiệp vuông chuẩn Retina (company-01..07.jpg)
│   └── patterns/                   # Họa tiết vector ẩn: trong-dong.svg & modern-transport-bridge.svg
├── src/
│   ├── api/
│   │   ├── axiosClient.ts          # Axios client + JWT Bearer interceptor + chuẩn hóa lỗi HTTP
│   │   └── services.ts             # Toàn bộ hàm gọi REST API khớp 100% snake_case với Backend
│   ├── components/
│   │   ├── CompanyLogo.tsx         # Hiển thị logo doanh nghiệp đồng nhất theo company_id
│   │   ├── EmailVerificationBanner.tsx # Thanh nhắc xác nhận email & gửi lại thư xác nhận
│   │   ├── Footer.tsx              # Chân trang thông tin Trường/Khoa, GVHD ThS. Trần Đức Thắng & 5 thành viên Nhóm 1
│   │   ├── Navbar.tsx              # Thanh điều hướng theo vai trò + lọc nhanh Việc lương cao / Làm từ xa / Tạo CV
│   │   ├── PaginationBar.tsx       # Phân trang chuẩn hóa
│   │   └── ProtectedRoute.tsx      # Bảo vệ route theo vai trò RBAC
│   ├── context/
│   │   ├── AuthContext.tsx         # Quản lý phiên JWT, /api/auth/me, login/register/logout
│   │   └── ToastContext.tsx        # Thông báo phản hồi trực quan tiếng Việt
│   ├── pages/
│   │   ├── HomeSearchPage.tsx      # Tìm việc tiếng Việt + Sidebar bộ lọc + Lưới kỹ năng nổi bật 4 cột + Lưu tin nhanh
│   │   ├── JobDetailPage.tsx       # Chi tiết tin, tình hình tuyển dụng, Lưu tin & Nộp hồ sơ ứng tuyển
│   │   ├── LoginPage.tsx           # Đăng nhập hệ thống
│   │   ├── RegisterPage.tsx        # Đăng ký tài khoản Ứng viên / Nhà tuyển dụng + thông báo kiểm tra email xác nhận
│   │   ├── VerifyEmailPage.tsx     # Xác nhận địa chỉ email qua token (/verify-email?token=...)
│   │   ├── AnalyticsPage.tsx       # Biểu đồ phễu chuyển đổi & Top kỹ năng kèm lương trung bình
│   │   ├── AdminPage.tsx           # Duyệt doanh nghiệp & Khóa/Mở tài khoản
│   │   ├── candidate/              # Resumes đa phiên bản, Saved Jobs, Applications timeline, Interviews
│   │   └── hr/                     # Hồ sơ công ty, Jobs, Applications, Interviews
│   ├── types/api.ts                # Kiểu TypeScript khớp 100% schema Backend
│   ├── utils/format.ts             # Định dạng tiền VND, ngày tiếng Việt, nhãn trạng thái tiếng Việt
│   ├── App.tsx                     # Cấu hình React Router (15 trang)
│   ├── index.css                   # Tailwind CSS + utility classes tông Cam UTT (#E94B02) & Xanh tím than (#19143C)
│   └── main.tsx                    # Entrypoint React
├── .env.example                    # Mẫu biến môi trường (VITE_API_BASE_URL=/api)
├── vercel.json                     # Cấu hình SPA rewrite & cache tĩnh cho Vercel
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
