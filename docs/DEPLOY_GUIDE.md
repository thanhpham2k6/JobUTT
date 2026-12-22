# Hướng dẫn Triển khai JobUTT lên Cloud (Miễn phí 100%)

Kiến trúc triển khai đầy đủ của **JobUTT** gồm 3 tầng chạy miễn phí, cho phép giảng viên và người dùng truy cập trực tiếp bằng đường link web từ bất kỳ đâu:

1. **Cơ sở dữ liệu:** **MongoDB Atlas (M0 Free — 512 MB, Replica Set 3 node sẵn có hỗ trợ ACID Transactions, `$jsonSchema` và Views)**
2. **Backend API (`backend/`):** **Render.com (Free Web Service)** — nhận cấu hình tự động từ file `render.yaml`
3. **Frontend Web (`frontend/`):** **Vercel (Hobby Free)** — nhận cấu hình SPA tự động từ file `frontend/vercel.json`

---

## Bước 1 — Khởi tạo MongoDB Atlas (M0 Free)
1. Truy cập https://www.mongodb.com/atlas → tạo Cluster **M0 Free** (chọn Region **Singapore** cho độ trễ thấp tại Việt Nam).
2. Vào **Network Access** → thêm `0.0.0.0/0` (cho phép Render kết nối).
3. Vào **Database Access** → tạo 2 tài khoản đúng mô hình RBAC 2 lớp:
   - `jobutt_app_rw`: quyền `readWrite` trên database `jobutt_db`.
   - `jobutt_report_ro`: quyền `read` trên database `jobutt_db` (hoặc Custom Role chỉ đọc 2 Views `v_recruitment_funnel`, `v_hot_skills_stats`).
4. Lấy 2 chuỗi kết nối `mongodb+srv://...` và chạy migration + seed từ máy cục bộ (dùng `--scale 0.25` ~48K bản ghi để vừa gọn gói 512 MB miễn phí, hoặc chạy mặc định 191K):
   ```bash
   # Trên máy local, tạm trỏ MONGO_ADMIN_URI / MONGO_APP_URI sang Atlas rồi chạy:
   npm --prefix backend run migrate:up
   npm --prefix backend run seed:admin
   npm --prefix backend run seed:scale -- --scale 0.25
   ```

---

## Bước 2 — Triển khai Backend lên Render.com
1. Truy cập https://dashboard.render.com → **New + → Blueprint** → chọn kho GitHub `thanhpham2k6/JobUTT`.
2. Render tự đọc file `render.yaml` ở gốc dự án và tạo service **`jobutt-backend`**.
3. Điền các biến môi trường còn thiếu:
   - `MONGO_APP_URI`: chuỗi Atlas của `jobutt_app_rw`
   - `MONGO_REPORT_URI`: chuỗi Atlas của `jobutt_report_ro`
   - `FRONTEND_URL`: link Vercel của bạn (VD: `https://jobutt.vercel.app`)
   - `CORS_ORIGIN`: `https://jobutt.vercel.app,https://*.vercel.app`
   - **Gửi email xác nhận thật qua Gmail SMTP:**
     - Bật Xác minh 2 bước trên tài khoản Gmail → tạo **App Password** (16 ký tự).
     - `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_SECURE=false`
     - `SMTP_USER=<gmail-cua-ban>@gmail.com`
     - `SMTP_PASS=<app-password-16-ky-tu>`
     - `SMTP_FROM="JobUTT <<gmail-cua-ban>@gmail.com>"`
4. Sau khi Deploy xong, kiểm tra `https://<ten-service>.onrender.com/api/health` trả về `200 OK`.

---

## Bước 3 — Triển khai Frontend lên Vercel
1. Truy cập https://vercel.com/new → chọn kho GitHub `thanhpham2k6/JobUTT`.
2. Cấu hình:
   - **Root Directory:** `frontend` *(bắt buộc chọn thư mục `frontend`)*
   - **Framework Preset:** `Vite` (Vercel tự nhận cùng `frontend/vercel.json`)
   - **Environment Variables:**
     - `VITE_API_BASE_URL` = `https://<ten-service>.onrender.com/api`
3. Nhấn **Deploy** → hoàn tất sau ~30 giây và nhận đường dẫn công khai dạng `https://jobutt.vercel.app`.
4. Quay lại Render cập nhật chính xác `FRONTEND_URL` và `CORS_ORIGIN` bằng tên miền Vercel vừa cấp (nếu khác tên dự kiến).

---

## Phương án dự phòng cực nhanh cho buổi demo trực tiếp (Không cần tạo tài khoản Cloud)
Nếu bạn muốn chia sẻ ngay máy đang chạy Docker `191,001` bản ghi thật cho giảng viên mở bằng điện thoại/máy khác trong phòng bảo vệ mà không cần tạo tài khoản Atlas/Render:
```powershell
# Cài 1 lần bằng winget (miễn phí, không cần đăng ký tài khoản):
winget install Cloudflare.cloudflared

# Mở link HTTPS công khai tạm thời trỏ vào Frontend (Vite tự proxy /api sang Backend :5000):
cloudflared tunnel --url http://localhost:5173
```
*(Nhớ thêm `allowedHosts: true` trong `frontend/vite.config.ts` hoặc dùng link tạm trên chính buổi demo).*
