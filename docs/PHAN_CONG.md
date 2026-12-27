# Bảng phân công & Kế hoạch triển khai — JobUTT (Nhóm 1)

> [Hướng dẫn cài đặt và nâng cấp an toàn](DEPLOY_GUIDE.md) · [Kết quả kiểm thử sau tuần 10](reports/JobUTT_KiemThu_Va_NangCap.md)
> Tài liệu này ghi nhận giai đoạn thực hiện đồ án. Các số liệu và câu lệnh cũ được giữ để đối chiếu. Khi vận hành, dùng hướng dẫn cập nhật ở trên.

> Đồ án Cơ sở dữ liệu — Đề tài 3: **Hệ thống Tuyển dụng và Tìm việc làm trực tuyến**
> Lớp học phần: **75DCHT21** · **Giảng viên hướng dẫn: ThS. Trần Đức Thắng** · Trường Đại học Công nghệ Giao thông Vận tải (UTT)
> Cập nhật lần cuối: Tuần 10 (Hoàn thành 10/10 tuần — đã đồng bộ toàn bộ mã nguồn, giao diện UTT & báo cáo)

---

## 1. Bảng phân công chi tiết

| STT | Thành viên | Vai trò | Phạm vi công việc chi tiết | Sản phẩm bàn giao | Đóng góp |
| :---: | --- | --- | --- | --- | :---: |
| 1 | **Phạm Văn Thanh** | Nhóm trưởng · Kiến trúc sư | • Thiết kế kiến trúc tổng thể hệ thống<br>• Hạ tầng CSDL: Docker Compose MongoDB 7.0 Replica Set `rs0`<br>• Khung Backend Express + TypeScript (cấu trúc thư mục, kết nối DB, xử lý lỗi)<br>• GitHub workflow: bảo vệ nhánh, review & merge PR<br>• RBAC 2 lớp (tầng API middleware + tầng dữ liệu/MongoDB role)<br>• Kiểm thử Jest + Supertest<br>• Tổng hợp báo cáo & slide | `docker/docker-compose.yml`, khung `backend/`, middleware RBAC, bộ test, báo cáo, slide | **23%** |
| 2 | **Bùi Văn Thắng** | Thiết kế CSDL | • Sơ đồ 7 Collection (quyết định Embedding / Referencing)<br>• Quản lý phiên bản lược đồ bằng `migrate-mongo`<br>• `$jsonSchema` với `validationLevel: strict`<br>• Unique Index & Partial Unique Index<br>• Faceted Search (`$facet`) cho tìm & lọc việc làm<br>• 2 Views thống kê | `docs/diagrams/`, thư mục migrations, pipeline `$facet`, 2 Views | **22%** |
| 3 | **Nguyễn Hữu Trọng** | Toàn vẹn & Hiệu năng | • 3 luồng Multi-document ACID Transaction (Ứng tuyển, Đặt lịch phỏng vấn, Chốt `HIRED`)<br>• Mongoose Hooks: chuẩn hóa tiếng Việt không dấu, đồng bộ `company_snapshot`<br>• Thiết kế 3 nhóm Index<br>• Benchmark `explain()` trên 100K–500K bản ghi (thực tế đã seed 191,001 bản ghi)<br>• Stress Test đồng thời bằng `Promise.all()` | Service transaction, hooks, migration index, báo cáo benchmark | **22%** |
| 4 | **Nguyễn Quang Lương** | Backend API · Dữ liệu | • API CRUD: `users`, `companies`, `resumes`, `saved_jobs`<br>• Script seeding 100K–500K bản ghi (thực tế 191,001 bản ghi) bằng `@faker-js/faker` (Batch Insert)<br>• Sao lưu / phục hồi bằng `mongodump` / `mongorestore` | Router/Controller 4 collection, script seed, script backup/restore | **16.5%** |
| 5 | **Vũ Quốc Doanh** | Backend API · Frontend | • API CRUD: `jobs`, danh sách `applications`<br>• Tài liệu API Swagger (OpenAPI) & Postman Collection<br>• Giao diện Web minh họa React + Vite + Tailwind CSS + Axios<br>• Phụ lục & kịch bản demo | Router/Controller `jobs`/`applications`, Swagger, Postman, `frontend/`, Phụ lục A–C | **16.5%** |
| | | | | **Tổng** | **100%** |

## 2. Kế hoạch triển khai 10 tuần

| Tuần | Nội dung công việc | Phụ trách chính | Đầu ra / Minh chứng | Trạng thái |
| :---: | --- | --- | --- | :---: |
| **1** | Khởi tạo repo GitHub, cấu trúc thư mục, `.gitignore`, `.editorconfig`; README, CONTRIBUTING, mẫu PR; bảng phân công & lộ trình | Thanh (cả nhóm review) | Repo có nhánh `main` + `dev`, commit khởi tạo, tài liệu quản trị | ✅ **Hoàn thành** |
| **2** | Sơ đồ Use Case 6 bước (3 tác nhân `CANDIDATE`/`HR`/`ADMIN`); sơ đồ Document Schema 7 Collection (Embedding vs. Referencing); JSON mẫu chuẩn; Docker Compose MongoDB 7.0 `rs0` + 2 tài khoản kỹ thuật (`jobutt_app_rw`, `jobutt_report_ro`) | Thanh, Thắng | `docs/diagrams/use-case.md`, `docs/diagrams/schema-7-collections.md`, `docs/schemas-sample.json`, `docker/`, `rs.status()` PRIMARY | ✅ **Hoàn thành** |
| **3** | Khung Backend Express + TS (kết nối DB, `/api/health`); cài `migrate-mongo`; `$jsonSchema` strict; Unique/Partial Unique Index theo sơ đồ Tuần 2 | Thanh, Thắng, Trọng | `.nvmrc`, `backend/` (7 Mongoose Models, Zod, Error Middleware), `migrations/` (`up/down` pass trên `rs0`) | ✅ **Hoàn thành** |
| **4** | Xác thực JWT & RBAC 2 lớp (cô lập doanh nghiệp `403`); đủ 7 nhóm API CRUD (`auth`, `users`, `companies`, `jobs`, `resumes`, `saved-jobs`, `applications`); Swagger UI (`/api/docs`) & Postman Collection v2.1 | Thanh, Lương, Doanh | `backend/src/modules/`, `backend/docs/openapi.yaml`, `docs/postman/JobUTT.postman_collection.json` | ✅ **Hoàn thành** |
| **5** | Migration v2 (2 Read-only Views `v_recruitment_funnel`, `v_hot_skills_stats` + kết nối `jobutt_report_ro` cho `/api/analytics`); Faceted Search (`GET /api/jobs/search` dùng `$facet`); Mongoose Hooks (chuẩn hóa `search_normalized`/`skills[]`, đồng bộ `company_snapshot` bằng `updateMany()`) | Thắng, Trọng | Migration v2 (2 Views RO), `jobutt_report_ro` + `/api/analytics`, Hooks đồng bộ `company_snapshot` & `$facet` | ✅ **Hoàn thành** |
| **6** | Module `interviews` và 3 luồng Multi-Document ACID Transaction (`session.withTransaction()` trên `rs0`: Ứng tuyển → Đặt lịch phỏng vấn → Chốt `HIRED`) kèm kiểm thử đồng thời (Concurrency/Rollback) | Trọng, Thanh | `backend/src/utils/transaction.ts`, `modules/interviews/`, 3 luồng ACID & Pass 4/4 Concurrency/Rollback | ✅ **Hoàn thành** |
| **7** | Seeding 191K bản ghi (`@faker-js/faker`, Batch Insert); Migration v3 (3 nhóm Index: Compound ESR, Multikey `skills[]`, Text tiếng Việt); benchmark `explain("executionStats")` Trước/Sau; Stress Test đồng thời `Promise.all()` | Lương, Trọng | `seed-scale.ts` (191,001 docs / 7.50s), `migrations/` v3, `docs/benchmarks/week7-explain-results.json` (6/6 `COLLSCAN → IXSCAN`, tăng tốc 3.6x–18.6x), Pass 4/4 Stress Test | ✅ **Hoàn thành** |
| **8** | Hoàn thiện giao diện Web minh họa `React + Vite + Tailwind CSS + Axios` (tìm kiếm tiếng Việt, sidebar `$facet`, nộp CV, duyệt đơn HR, biểu đồ Views) & Bộ kiểm thử tự động `Jest + Supertest` | Doanh, Thanh | `frontend/` (5 phân khu, 15 trang nhận diện UTT kết nối 191K docs) + `backend/tests/` (4 suites / 14 test cases PASS 100%, Coverage 81.64% Stmts / 90.72% Funcs / 83.49% Lines), `docs/benchmarks/week8-jest-summary.txt` | ✅ **Hoàn thành** |
| **9** | Viết script sao lưu nóng (`mongodump --oplog`), diễn tập xóa nhầm Collection & khôi phục (`mongorestore --oplogReplay --drop`), lập biên bản đối chiếu & kiểm định toàn vẹn | Lương, Thanh (cả nhóm) | `scripts/backup-mongo.{ps1,sh}`, `scripts/restore-mongo.{ps1,sh}`, `db:verify`, `docs/reports/JobUTT_BienBan_SaoLuu_PhucHoi_Tuan9.md` (Backup `17.06 MB` / `1.43s`, RTO `8.05s`, khôi phục 100% `191,001` docs & `IXSCAN`) | ✅ **Hoàn thành** |
| **10** | Bổ sung ảnh nghiệm thu Tuần 5–9, hoàn thiện báo cáo tổng kết cuối kỳ, slide bảo vệ & kịch bản demo trực tiếp | Thanh, Doanh (cả nhóm) | `docs/screenshots/08–12*.png`, `JobUTT_BaoCao_TongKet_Nhom1.{docx,pdf}`, `JobUTT_Slide_BaoVe_Nhom1.pptx` (17 slide), `JobUTT_KichBan_Demo_BaoVe.md` | ✅ **Hoàn thành (10/10)** |

## 3. Quy ước cập nhật

- Cuối mỗi tuần, Nhóm trưởng cập nhật cột **Trạng thái**: `Kế hoạch` → `Đang thực hiện` → `Hoàn thành`.
- Mỗi đầu ra phải có **minh chứng**: link PR đã merge vào `dev` và/hoặc ảnh trong `docs/screenshots/`.
- Thay đổi phân công phải được cả nhóm thống nhất và ghi lại tại mục 4.

## 4. Nhật ký thay đổi phân công

| Ngày | Nội dung thay đổi | Người cập nhật |
| --- | --- | --- |
| Tuần 1 | Khởi tạo bảng phân công & kế hoạch 10 tuần | Phạm Văn Thanh |
| Tuần 2 | Đổi tên vai trò `EMPLOYER` → `HR`; chuyển "Thiết kế lược đồ 7 Collection" lên Tuần 2, chuyển "Khung Backend Express + TS" sang Tuần 3 | Phạm Văn Thanh |
| Tuần 4 | Đồng bộ lộ trình Tuần 4–7 khớp thực tế & Đề cương chi tiết: hoàn tất đủ 7 nhóm CRUD tại Tuần 4; Tuần 5 làm Migration v2 (2 Views + `jobutt_report_ro`), `$facet` & Mongoose Hooks; Tuần 6 làm `interviews` & 3 luồng ACID Transaction; Tuần 7 làm Seeding 500K & Benchmark Index | Phạm Văn Thanh |
| Tuần 7 | Đồng bộ toàn bộ lộ trình Tuần 1–10 (căn khớp Tuần 8–9 theo Đề cương gốc: Tuần 8 làm Frontend + Jest/Supertest, Tuần 9 làm Backup/Restore + Biên bản), thống nhất mốc dữ liệu thực tế 191,001 bản ghi (khung 100K–500K) và cập nhật tài liệu kỹ thuật | Phạm Văn Thanh |
| Tuần 8 | Hoàn thành trọn bộ Tuần 8: Giao diện Web `frontend/` (React + Vite + Tailwind CSS + Axios) và Bộ kiểm thử tự động tích hợp `Jest + Supertest` (4 suites / 14 test cases PASS 100%, Coverage 83.46% Stmts, bảo toàn nguyên 191,001 docs) | Phạm Văn Thanh |
| Tuần 9 | Hoàn thành trọn bộ Tuần 9: bộ script `backup-mongo.{ps1,sh}` / `restore-mongo.{ps1,sh}` + `db:verify`, diễn tập drop `jobs` & `applications` (-100,000 docs) và khôi phục nguyên trạng 100% trong RTO 8.05s, lập biên bản đối chiếu Tuần 9 | Phạm Văn Thanh |
| Tuần 10 | Hoàn thành trọn bộ **10/10 tuần**: bổ sung 5 ảnh & biểu đồ nghiệm thu (`08–12*.png`), xuất Báo cáo Tổng kết cuối kỳ (`.docx`/`.pdf`), bộ 17 Slide bảo vệ (`.pptx`) và Kịch bản Demo 10–12 phút kèm 10 câu hỏi phản biện | Phạm Văn Thanh |
| Sau Tuần 10 | Chuẩn hóa giao diện người dùng theo bộ màu nhận diện UTT (`#E94B02` & `#19143C`, logo JobUTT, họa tiết Trống đồng & Tàu cao tốc, Footer thông tin Nhóm 1 & GVHD **ThS. Trần Đức Thắng**), bổ sung xác nhận email đăng ký (Nodemailer) + cấu hình triển khai Vercel/Render và đồng bộ lại toàn bộ Báo cáo/Slide | Phạm Văn Thanh & Cả nhóm |
