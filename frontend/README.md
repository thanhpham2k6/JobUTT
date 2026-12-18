# JobUTT Frontend

> Giao diện Web **React + Vite + TypeScript + Tailwind CSS + Axios + Recharts** kết nối trực tiếp Backend JobUTT (`http://localhost:5000/api`).

## 1. Tính năng chính

- **Bộ nhận diện Xanh Navy & Cam nhạt UTT** kèm nút chuyển **Chế độ Sáng / Tối** (lưu `localStorage`, sửa triệt để tương phản dropdown).
- **Trang chủ & Tìm kiếm nâng cao (`$facet` 5 nhánh):** Thanh tìm kiếm tiếng Việt không dấu (debounce 350ms), lọc theo thành phố, hình thức (`REMOTE`/`HYBRID`/`ONSITE`), khung lương VNĐ, kỹ năng hot từ View `v_hot_skills_stats`, bố cục **Split View 2 cột**.
- **Cổng Ứng viên (`CANDIDATE`):** Trình soạn CV cấu trúc + Xem trước trực tiếp (`/api/resumes`), lưu tin (`/api/saved-jobs`), nộp hồ sơ kèm `cover_letter` (ACID #1), theo dõi vòng đời 5 bước, thư mời phỏng vấn và chuông thông báo.
- **Cổng Nhà tuyển dụng (`HR`):** Đăng ký hồ sơ doanh nghiệp theo `tax_code`, đăng tin tuyển dụng, duyệt CV qua Drawer trượt, đặt lịch phỏng vấn chống trùng ca (ACID #2), chốt `HIRED` tự động đóng tin (ACID #3).
- **Cổng Quản trị (`ADMIN`):** Duyệt doanh nghiệp `PENDING → VERIFIED/REJECTED`, khóa/mở tài khoản, và 2 biểu đồ từ Read-only Views (`v_recruitment_funnel`, `v_hot_skills_stats`).

## 2. Cài đặt & Khởi chạy

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Mở trình duyệt tại `http://localhost:5173`.
*(Đảm bảo MongoDB Docker `rs0` và Backend Node.js tại `http://localhost:5000` đang chạy.)*
