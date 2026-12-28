# JobUTT Web Frontend

> [Hướng dẫn cài đặt và nâng cấp an toàn](../docs/DEPLOY_GUIDE.md) · [Kết quả kiểm thử sau tuần 10](../docs/reports/JobUTT_KiemThu_Va_NangCap.md)

> **React 18 + Vite + TypeScript + Tailwind CSS + Axios** — Giao diện Web tiếng Việt mang nhận diện **Trường Đại học Công nghệ Giao thông Vận tải (UTT)** của đồ án **JobUTT** (Đề tài 3 · Nhóm 1 · Lớp `75DCHT21` · **GVHD: ThS. Trần Đức Thắng**).

## 1. Yêu cầu môi trường

- **Node.js `>= 22.0.0`** (xem [`.nvmrc`](../.nvmrc)).
- **MongoDB 7.0 Replica Set `rs0`** đang chạy (xem [`docker/README.md`](../docker/README.md)).
- **Backend API** đang chạy tại `http://localhost:5000` (xem [`backend/README.md`](../backend/README.md)).

## 2. Cấu trúc thư mục

```text
frontend/
├── e2e/                            # Kịch bản Playwright E2E với API mô phỏng (recruitment.spec.ts — 16 tests)
├── e2e-isolated/                   # Kịch bản Playwright E2E toàn ngăn xếp trên MongoDB tạm cô lập (1 fullstack test)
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
│   │   ├── HrCompanyRequiredNotice.tsx # Hướng dẫn HR chưa liên kết doanh nghiệp sang /hr/company
│   │   ├── Navbar.tsx              # Thanh điều hướng theo vai trò + lọc nhanh Việc lương cao / Làm từ xa / Tạo CV
│   │   ├── PaginationBar.tsx       # Phân trang chuẩn hóa
│   │   ├── ProtectedRoute.tsx      # Bảo vệ route theo vai trò RBAC
│   │   └── ResumePreview.tsx       # Hiển thị bản chụp CV hoặc chi tiết CV ứng viên
│   ├── context/
│   │   ├── AuthContext.tsx         # Quản lý phiên JWT, /api/auth/me, login/register/logout
│   │   └── ToastContext.tsx        # Thông báo phản hồi trực quan tiếng Việt
│   ├── hooks/                      # useApplicationList.ts, useResendVerification.ts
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
│   ├── utils/                      # format.ts (tiền VND, ngày VN, nhãn trạng thái), application.ts
│   ├── App.tsx                     # Cấu hình React Router (15 trang)
│   ├── index.css                   # Tailwind CSS + utility classes tông Cam UTT (#E94B02) & Xanh tím than (#19143C)
│   └── main.tsx                    # Entrypoint React
├── .env.example                    # Mẫu biến môi trường (VITE_API_BASE_URL=/api)
├── playwright.config.ts            # Cấu hình Playwright cho E2E mô phỏng
├── playwright.isolated.config.ts   # Cấu hình Playwright cho E2E fullstack cô lập
├── vercel.json                     # Cấu hình SPA rewrite & cache tĩnh cho Vercel
├── index.html
├── package.json
├── postcss.config.js
├── tailwind.config.js
├── tsconfig.json
├── tsconfig.e2e.json               # Kiểm tra kiểu TypeScript cho src, e2e & e2e-isolated
└── vite.config.ts                  # Proxy /api -> http://localhost:5000
```

## 3. Cài đặt & Cấu hình

Từ gốc dự án, chạy `npm --prefix frontend ci`. Nếu cần cấu hình riêng, chỉ tạo `frontend/.env` từ `frontend/.env.example` khi tệp đích chưa tồn tại.

Mặc định `VITE_API_BASE_URL=/api` đi qua **Vite dev proxy** (`/api` → `http://localhost:5000`), tránh hoàn toàn lỗi CORS khi phát triển cục bộ. Có thể đặt `VITE_API_BASE_URL=http://localhost:5000/api` nếu gọi trực tiếp Backend (Backend đã mở CORS cho `http://localhost:5173`).

## 4. Lệnh chạy & Kiểm tra

Chạy các lệnh sau trong `frontend/`.

```bash
# Kiểm tra kiểu TypeScript (0 lỗi)
npx tsc --noEmit

# Build bản production vào dist/
npm run build

# Chạy máy chủ phát triển tại http://localhost:5173
npm run dev
```

## 5. Demo và kiểm thử

Tài khoản `hr2@jobutt-seed.vn` và `candidate2@jobutt-seed.vn` dùng `SEED_DEMO_PASSWORD` nếu đã cấu hình khi seed. ADMIN dùng `SEED_ADMIN_EMAIL` và mật khẩu được đặt khi tạo tài khoản. Không nạp lại dữ liệu để thay mật khẩu.

Chạy `npm run test:e2e` với Chromium hoặc Chrome để kiểm tra giao diện bằng API mô phỏng. Từ gốc dự án, `npm --prefix backend run test:fullstack` chạy thêm kịch bản nộp và sửa CV rồi kiểm tra bản nộp từ tài khoản HR trên MongoDB tạm.
