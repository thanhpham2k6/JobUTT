# Ghi chú thay đổi so với bản gốc (`dev` → `feature/frontend-react-ui`)

> **Dự án:** JobUTT — Nhóm 1 (UTT)  
> **Nhánh phát triển:** `feature/frontend-react-ui` (tách từ `dev`)  
> **Phạm vi ảnh hưởng:** Chỉ thay đổi trong thư mục `frontend/` (**không chỉnh sửa** bất kỳ file nào của `backend/`, `docker/`, `docs/` hay thư mục gốc).

---

## 1. Tóm tắt so sánh với bản gốc (`dev`)

| Hạng mục | Bản gốc (`dev`) | Sau khi chỉnh sửa (`feature/frontend-react-ui`) |
| :--- | :--- | :--- |
| Thư mục `frontend/` | Trống (chỉ có 1 file `.gitkeep`) | Hoàn thiện ứng dụng **React 19 + Vite 6 + TypeScript + Tailwind CSS v4 + Axios + Recharts** (30 file mã nguồn & cấu hình) |
| Thư mục `backend/` | Nguyên bản Tuần 1–7 | **Giữ nguyên 100%** (không sửa code, không sửa migration) |
| Thư mục `docker/` | Nguyên bản MongoDB 7.0 `rs0` | **Giữ nguyên 100%** |
| File nhạy cảm / sinh tự động | Loại trừ bởi `.gitignore` | `.env`, `node_modules/`, `dist/` đều được `.gitignore` bỏ qua, không đẩy lên Git |

---

## 2. Chi tiết các file đã xóa và thêm mới

### A. File đã xóa (1 file)
- `frontend/.gitkeep` *(không còn cần vì đã có mã nguồn dự án React)*

### B. Cấu hình & Tài liệu dự án Frontend (7 file)
- `frontend/package.json` & `frontend/package-lock.json` — Khai báo dependencies (`react`, `react-router-dom`, `axios`, `lucide-react`, `recharts`, `tailwindcss`, `@tailwindcss/vite`, `typescript`, `vite`).
- `frontend/vite.config.ts` — Cấu hình Vite + Tailwind v4 + proxy `/api` → `http://localhost:5000`.
- `frontend/tsconfig.json` & `frontend/src/vite-env.d.ts` — Cấu hình TypeScript strict và typing cho `import.meta.env`.
- `frontend/index.html` — Trang gốc HTML, gắn mặc định `theme-light`.
- `frontend/.env.example` — Mẫu biến môi trường `VITE_API_BASE_URL=http://localhost:5000/api`.
- `frontend/README.md` — Hướng dẫn cài đặt và chạy Frontend cho cả nhóm.

### C. Tầng API, Types & Contexts (7 file)
- `frontend/src/types/api.ts` — Định nghĩa đầy đủ kiểu dữ liệu khớp 100% 7 Collection + 2 Views của Backend (`User`, `Company`, `Job`, `JobSearchFacetData`, `Resume`, `SavedJob`, `Application`, `Interview`, `FunnelItem`, `HotSkillItem`).
- `frontend/src/api/client.ts` — Axios client tự động đính kèm `Authorization: Bearer <token>` và chuẩn hóa đọc lỗi `400 / 401 / 403 / 409`.
- `frontend/src/api/endpoints.ts` — Tích hợp toàn bộ 25 đường dẫn API của Backend (`health`, `auth`, `users`, `companies`, `jobs`, `resumes`, `saved-jobs`, `applications`, `interviews`, `analytics`).
- `frontend/src/context/AuthContext.tsx` — Quản lý phiên đăng nhập JWT, tự khôi phục tài khoản qua `GET /api/auth/me`.
- `frontend/src/context/ThemeContext.tsx` — Chuyển đổi 2 chế độ **Sáng / Tối** (lưu `localStorage`).
- `frontend/src/context/ToastContext.tsx` — Hiển thị thông báo trạng thái & lỗi nghiệp vụ trực quan.
- `frontend/src/utils/visuals.ts` — Danh mục ngành nghề, khung lương VNĐ, định dạng tiền/ngày, và bộ tạo ảnh minh họa SVG an toàn XML (không bị vỡ ảnh hay cắt chữ).

### D. Hệ thống Giao diện & Components dùng chung (5 file)
- `frontend/src/index.css` — Hệ màu **Xanh Navy & Cam nhạt UTT** cho cả Light Mode & Dark Mode, sửa triệt để lỗi độ tương phản `<select><option>` trên Windows.
- `frontend/src/components/Navbar.tsx` — Header xanh UTT, menu không xuống dòng, nút chuyển **Sáng/Tối**, **Chuông thông báo lịch phỏng vấn**, menu `Tôi ▾` kiểu LinkedIn và nút chuyển nhanh **Dành cho Nhà Tuyển Dụng**.
- `frontend/src/components/CustomSelect.tsx` — Dropdown tùy biến đồng bộ màu Sáng/Tối.
- `frontend/src/components/JobCard.tsx` — Thẻ việc làm dạng lưới & dạng gọn cho Split View kèm nút lưu tin.
- `frontend/src/components/ApplyModal.tsx` — Hộp thoại chọn phiên bản CV (`/api/resumes/me`) và nhập `cover_letter` để nộp đơn (`POST /api/applications` — ACID #1).

### E. Các trang chức năng theo 3 vai trò (10 file)
- `frontend/src/App.tsx` & `frontend/src/main.tsx` — Định tuyến React Router + `ProtectedRoute` phân quyền `CANDIDATE / HR / ADMIN`.
- `frontend/src/pages/HomePage.tsx` — Trang chủ Hero Xanh–Cam mềm, thanh tìm kiếm 3 ngăn, cụm từ khóa hot lấy từ View `v_hot_skills_stats`, danh mục ngành nghề và lưới việc làm mới nhất.
- `frontend/src/pages/JobsSearchPage.tsx` — Trang lọc chuyên sâu `$facet` 5 nhánh (`by_city`, `by_work_mode`, `by_salary_bucket`, `by_skills`), debounce 350ms, đo thời gian phản hồi (ms) và **Split View 2 cột** kiểu LinkedIn Jobs.
- `frontend/src/pages/AuthPage.tsx` — Đăng nhập / Đăng ký (`CANDIDATE` & `HR`), có nút điền nhanh tài khoản demo `ADMIN` / `HR`.
- `frontend/src/pages/ProfilePage.tsx` — Hồ sơ tài khoản cá nhân hiển thị vai trò & trạng thái bảo mật.
- `frontend/src/pages/CandidateResumesPage.tsx` — Trình tạo/sửa CV đa phiên bản có cấu trúc (`skills[]`, thêm/xóa nhiều dòng `educations[]` và `experiences[]`) kèm **Xem trước CV trực tiếp**.
- `frontend/src/pages/CandidateApplicationsPage.tsx` — Theo dõi đơn ứng tuyển 5 mốc, hiển thị **Thư mời phỏng vấn**, nhật ký `status_history[]` và danh sách **Việc làm đã lưu**.
- `frontend/src/pages/HrDashboardPage.tsx` — Cổng HR: đăng ký & sửa hồ sơ doanh nghiệp (đồng bộ `company_snapshot`), đăng/sửa/xóa/lọc tin tuyển dụng, Drawer xem CV ứng viên, đặt lịch phỏng vấn chống trùng ca (`409` PUQ — ACID #2), cập nhật kết quả PV, chốt `HIRED` tự động đóng tin (ACID #3) và tab **Thống kê Phễu Views (`v_recruitment_funnel`)** cô lập riêng doanh nghiệp.
- `frontend/src/pages/AdminDashboardPage.tsx` — Cổng Admin: 2 biểu đồ Recharts đọc từ `v_recruitment_funnel` & `v_hot_skills_stats`, duyệt doanh nghiệp `PENDING → VERIFIED/REJECTED` và khóa/mở tài khoản.

---

## 3. Kiểm chứng đã thực hiện

- [x] `npm run typecheck` (`tsc --noEmit`): **0 lỗi TypeScript**.
- [x] `npm run build` (`tsc -b && vite build`): **Đóng gói production thành công** (`dist/`).
- [x] Không đụng chạm vào dữ liệu/code `backend/` hay `docker/`.
- [x] Không chứa `.env`, `node_modules/`, `dist/` trong danh sách commit.

---

## 4. Hướng dẫn chạy kiểm thử nhanh (cho Reviewer)

```powershell
# 1. Khởi động MongoDB 7.0 Replica Set rs0 (tại thư mục gốc JobUTT/)
docker compose -f docker/docker-compose.yml up -d

# 2. Chạy Backend API (tại backend/)
cd backend
npm run dev

# 3. Chạy Frontend (tại frontend/)
cd ../frontend
npm install
copy .env.example .env
npm run dev
# -> Truy cập http://localhost:5173
```
