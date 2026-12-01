# Bảng phân công & Kế hoạch triển khai — JobUTT (Nhóm 1)

> Đồ án Cơ sở dữ liệu — Đề tài 3: **Hệ thống Tuyển dụng và Tìm việc làm trực tuyến**
> Cập nhật lần cuối: Tuần 4

---

## 1. Bảng phân công chi tiết

| STT | Thành viên | Vai trò | Phạm vi công việc chi tiết | Sản phẩm bàn giao | Đóng góp |
| :---: | --- | --- | --- | --- | :---: |
| 1 | **Phạm Văn Thanh** | Nhóm trưởng · Kiến trúc sư | • Thiết kế kiến trúc tổng thể hệ thống<br>• Hạ tầng CSDL: Docker Compose MongoDB 7.0 Replica Set `rs0`<br>• Khung Backend Express + TypeScript (cấu trúc thư mục, kết nối DB, xử lý lỗi)<br>• GitHub workflow: bảo vệ nhánh, review & merge PR<br>• RBAC 2 lớp (tầng API middleware + tầng dữ liệu/MongoDB role)<br>• Kiểm thử Jest + Supertest<br>• Tổng hợp báo cáo & slide | `docker/docker-compose.yml`, khung `backend/`, middleware RBAC, bộ test, báo cáo, slide | **23%** |
| 2 | **Bùi Văn Thắng** | Thiết kế CSDL | • Sơ đồ 7 Collection (quyết định Embedding / Referencing)<br>• Quản lý phiên bản lược đồ bằng `migrate-mongo`<br>• `$jsonSchema` với `validationLevel: strict`<br>• Unique Index & Partial Unique Index<br>• Faceted Search (`$facet`) cho tìm & lọc việc làm<br>• 2 Views thống kê | `docs/diagrams/`, thư mục migrations, pipeline `$facet`, 2 Views | **22%** |
| 3 | **Nguyễn Hữu Trọng** | Toàn vẹn & Hiệu năng | • 3 luồng Multi-document ACID Transaction (Ứng tuyển, Đặt lịch phỏng vấn, Chốt `HIRED`)<br>• Mongoose Hooks: chuẩn hóa tiếng Việt không dấu, đồng bộ `company_snapshot`<br>• Thiết kế 3 nhóm Index<br>• Benchmark `explain()` trên 500K bản ghi<br>• Stress Test đồng thời bằng `Promise.all()` | Service transaction, hooks, migration index, báo cáo benchmark | **22%** |
| 4 | **Nguyễn Quang Lương** | Backend API · Dữ liệu | • API CRUD: `users`, `companies`, `resumes`, `saved_jobs`<br>• Script seeding 100K – 500K bản ghi bằng `@faker-js/faker` (Batch Insert)<br>• Sao lưu / phục hồi bằng `mongodump` / `mongorestore` | Router/Controller 4 collection, script seed, script backup/restore | **16.5%** |
| 5 | **Vũ Quốc Doanh** | Backend API · Frontend | • API CRUD: `jobs`, danh sách `applications`<br>• Tài liệu API Swagger (OpenAPI) & Postman Collection<br>• Giao diện Web minh họa React + Vite + Tailwind CSS + Axios<br>• Phụ lục & kịch bản demo | Router/Controller `jobs`/`applications`, Swagger, Postman, `frontend/`, Phụ lục A–C | **16.5%** |
| | | | | **Tổng** | **100%** |

## 2. Kế hoạch triển khai 10 tuần

| Tuần | Nội dung công việc | Phụ trách chính | Đầu ra / Minh chứng | Trạng thái |
| :---: | --- | --- | --- | :---: |
| **1** | Khởi tạo repo GitHub, cấu trúc thư mục, `.gitignore`, `.editorconfig`; README, CONTRIBUTING, mẫu PR; bảng phân công & lộ trình | Thanh (cả nhóm review) | Repo có nhánh `main` + `dev`, commit khởi tạo, tài liệu quản trị | ✅ **Hoàn thành** |
| **2** | Sơ đồ Use Case 6 bước (3 tác nhân `CANDIDATE`/`HR`/`ADMIN`); sơ đồ Document Schema 7 Collection (Embedding vs. Referencing); JSON mẫu chuẩn; Docker Compose MongoDB 7.0 `rs0` + 2 tài khoản kỹ thuật (`jobutt_app_rw`, `jobutt_report_ro`) | Thanh, Thắng | `docs/diagrams/use-case.md`, `docs/diagrams/schema-7-collections.md`, `docs/schemas-sample.json`, `docker/`, `rs.status()` PRIMARY | ✅ **Hoàn thành** |
| **3** | Khung Backend Express + TS (kết nối DB, `/api/health`); cài `migrate-mongo`; `$jsonSchema` strict; Unique/Partial Unique Index theo sơ đồ Tuần 2 | Thanh, Thắng, Trọng | `.nvmrc`, `backend/` (7 Mongoose Models, Zod, Error Middleware), `migrations/` (`up/down` pass trên `rs0`) | ✅ **Hoàn thành** |
| **4** | Xác thực JWT & RBAC 2 lớp (cô lập doanh nghiệp `403`); API CRUD (`auth`, `users`, `companies`, `jobs`, `resumes`, `saved-jobs`, đọc `applications`); Swagger UI (`/api/docs`) & Postman Collection | Thanh, Lương, Doanh | `backend/src/modules/`, `backend/docs/openapi.yaml`, `docs/postman/JobUTT.postman_collection.json` | ✅ **Hoàn thành** |
| **5** | API CRUD đợt 2 (`resumes`, `saved_jobs`, `applications`); 3 luồng ACID Transaction (Ứng tuyển → Phỏng vấn → `HIRED`) | Lương, Doanh, Trọng | Luồng nghiệp vụ 6 bước chạy end-to-end, ảnh rollback transaction | 🗓️ Kế hoạch |
| **6** | Seeding 100K – 500K bản ghi (Batch Insert); Faceted Search `$facet`; 2 Views thống kê | Lương, Thắng | Script seed + thời gian chạy, API tìm kiếm & thống kê | 🗓️ Kế hoạch |
| **7** | 3 nhóm Index; benchmark `explain("executionStats")` trên 500K bản ghi; Stress Test `Promise.all()` | Trọng | Bảng so sánh trước/sau Index (COLLSCAN → IXSCAN), kết quả stress test | 🗓️ Kế hoạch |
| **8** | Giao diện React + Vite + Tailwind; hoàn thiện Swagger & Postman; backup/restore | Doanh, Lương | Web demo, Postman Collection, script `mongodump`/`mongorestore` | 🗓️ Kế hoạch |
| **9** | Kiểm thử Jest + Supertest; tích hợp & sửa lỗi; chụp ảnh nghiệm thu | Thanh (cả nhóm) | Báo cáo test/coverage, ảnh trong `docs/screenshots/` (Phụ lục A–C) | 🗓️ Kế hoạch |
| **10** | Hoàn thiện báo cáo, slide; tổng duyệt demo; bảo vệ đồ án | Thanh, Doanh (cả nhóm) | Báo cáo cuối kỳ, slide, demo | 🗓️ Kế hoạch |

## 3. Quy ước cập nhật

- Cuối mỗi tuần, Nhóm trưởng cập nhật cột **Trạng thái**: `Kế hoạch` → `Đang thực hiện` → `Hoàn thành`.
- Mỗi đầu ra phải có **minh chứng**: link PR đã merge vào `dev` và/hoặc ảnh trong `docs/screenshots/`.
- Thay đổi phân công phải được cả nhóm thống nhất và ghi lại tại mục 4.

## 4. Nhật ký thay đổi phân công

| Ngày | Nội dung thay đổi | Người cập nhật |
| --- | --- | --- |
| Tuần 1 | Khởi tạo bảng phân công & kế hoạch 10 tuần | Phạm Văn Thanh |
| Tuần 2 | Đổi tên vai trò `EMPLOYER` → `HR`; chuyển "Thiết kế lược đồ 7 Collection" lên Tuần 2, chuyển "Khung Backend Express + TS" sang Tuần 3 | Phạm Văn Thanh |
