# JobUTT — Hệ thống Tuyển dụng và Tìm việc làm trực tuyến

> **Bản cập nhật sau tuần 10** · [Hướng dẫn cài đặt và nâng cấp an toàn](docs/DEPLOY_GUIDE.md) · [Kết quả kiểm thử và thay đổi nghiệp vụ](docs/reports/JobUTT_KiemThu_Va_NangCap.md)

> **Đồ án Cơ sở dữ liệu — Đề tài 3** · Nhóm 1 · Lớp `75DCHT21` · Trường Đại học Công nghệ Giao thông Vận tải (UTT)
>
> **Giảng viên hướng dẫn:** **ThS. Trần Đức Thắng**
>
> Hệ QTCSDL: **MongoDB 7.0** (Replica Set `rs0`) · Backend: **Node.js + Express + TypeScript** · Frontend: **React + Vite + Tailwind CSS**

---

## Mục lục

1. [Giới thiệu đề tài](#1-giới-thiệu-đề-tài)
2. [Quy trình nghiệp vụ 6 bước](#2-quy-trình-nghiệp-vụ-6-bước)
3. [Tech Stack](#3-tech-stack)
4. [Tóm tắt 7 Collection](#4-tóm-tắt-7-collection)
5. [Thành viên nhóm](#5-thành-viên-nhóm)
6. [Cấu trúc thư mục](#6-cấu-trúc-thư-mục)
7. [Lộ trình 10 tuần](#7-lộ-trình-10-tuần)
8. [Quy tắc làm việc nhóm](#8-quy-tắc-làm-việc-nhóm)

---

## 1. Giới thiệu đề tài

**JobUTT** là hệ thống tuyển dụng và tìm việc làm trực tuyến kết nối **Doanh nghiệp (Nhà tuyển dụng)** với **Ứng viên** (sinh viên, người tìm việc), dưới sự kiểm duyệt của **Quản trị viên**.

Trọng tâm của đồ án là **thiết kế và khai thác CSDL NoSQL MongoDB**:

- Thiết kế lược đồ 7 Collection kết hợp **Embedding / Referencing** hợp lý.
- Ràng buộc dữ liệu chặt chẽ bằng **`$jsonSchema` (validationLevel `strict`)**, **Unique / Partial Unique Index**.
- Đảm bảo toàn vẹn bằng **Multi-document ACID Transaction** (yêu cầu Replica Set `rs0`).
- Tìm kiếm & lọc đa chiều bằng **Faceted Search (`$facet`)**, thống kê bằng **Views**.
- Tối ưu hiệu năng bằng **Index** và đo đạc bằng **`explain()`** trên tập dữ liệu **100K – 500K bản ghi**.
- Bảo mật bằng **RBAC 2 lớp** (tầng API và tầng dữ liệu).

### Tác nhân (Actor)

| Tác nhân | Vai trò chính |
| --- | --- |
| `ADMIN` | Xác thực doanh nghiệp, kiểm duyệt tin tuyển dụng, xem thống kê |
| `HR` | Nhân sự tuyển dụng: đăng ký công ty theo `tax_code`, đăng tin, duyệt đơn, đặt lịch phỏng vấn, chốt `HIRED` |
| `CANDIDATE` | Quản lý CV, tìm & lọc việc làm, lưu tin, ứng tuyển, theo dõi trạng thái |

## 2. Quy trình nghiệp vụ 6 bước

```mermaid
flowchart LR
    A["1. Xác thực Doanh nghiệp"] --> B["2. Đăng tin tuyển dụng"]
    B --> C["3. Tìm & lọc việc làm ($facet)"]
    C --> D["4. Ứng tuyển"]
    D --> E["5. Lịch phỏng vấn"]
    E --> F["6. Chốt HIRED"]
```

| Bước | Nghiệp vụ | Collection liên quan | Kỹ thuật CSDL nổi bật |
| --- | --- | --- | --- |
| 1 | **Xác thực Doanh nghiệp** — Admin duyệt hồ sơ công ty (`PENDING → VERIFIED`) | `companies`, `users` | `$jsonSchema`, Unique Index (mã số thuế) |
| 2 | **Đăng tin** — Doanh nghiệp đã xác thực đăng tin tuyển dụng | `jobs`, `companies` | Embedding `company_snapshot`, Mongoose Hooks |
| 3 | **Tìm & lọc** — Ứng viên tìm kiếm không dấu, lọc theo ngành, địa điểm, mức lương… | `jobs`, `saved_jobs` | `$facet`, Compound / Text Index, chuẩn hóa không dấu |
| 4 | **Ứng tuyển** — Ứng viên nộp CV vào tin tuyển dụng | `applications`, `resumes`, `jobs` | ACID Transaction, **Compound Unique Index** (`uq_applications_candidate_job`) chống nộp trùng |
| 5 | **Lịch phỏng vấn** — Doanh nghiệp đặt lịch phỏng vấn | `interviews`, `applications` | ACID Transaction (tạo lịch + cập nhật trạng thái đơn), **4 Partial Unique Index** (`status: "SCHEDULED"`) chống trùng ca |
| 6 | **Chốt `HIRED`** — Doanh nghiệp chốt tuyển, cập nhật số lượng tuyển | `applications`, `jobs` | ACID Transaction, Views thống kê |

## 3. Tech Stack

| Tầng | Công nghệ | Mục đích |
| --- | --- | --- |
| CSDL | **MongoDB 7.0** — Replica Set `rs0` | Lưu trữ chính, hỗ trợ Multi-document Transaction |
| Hạ tầng | **Docker Compose** | Dựng cụm MongoDB `rs0` đồng nhất cho cả nhóm |
| Runtime | **Node.js (LTS)** | Môi trường chạy Backend |
| Backend | **Express + TypeScript** | REST API |
| ODM | **Mongoose** | Model, Hooks (`pre`/`post`), Transaction session |
| Validation | **Zod** | Kiểm tra dữ liệu đầu vào tầng API |
| Migration | **`migrate-mongo`** | Quản lý phiên bản lược đồ, `$jsonSchema`, Index, Views |
| Seeding | **`@faker-js/faker`** | Sinh 100K – 500K bản ghi (Batch Insert) |
| Tài liệu API | **Swagger (OpenAPI) / Postman** | Mô tả & kiểm thử thủ công API |
| Kiểm thử | **Jest + Supertest** | Unit test & Integration test API |
| Frontend | **React + Vite + Tailwind CSS + Axios** | Giao diện Web minh họa |
| Sao lưu | **`mongodump` / `mongorestore`** | Backup / Restore dữ liệu |
| Quản lý mã nguồn | **Git + GitHub** | Git Flow rút gọn (`main` / `dev` / `feature/*`) |

## 4. Tóm tắt 7 Collection

| # | Collection | Mô tả | Quan hệ chính |
| --- | --- | --- | --- |
| 1 | `users` | Tài khoản đăng nhập, vai trò `ADMIN` / `HR` / `CANDIDATE` | Reference → `companies` (`company_id`, dành cho HR) |
| 2 | `companies` | Hồ sơ doanh nghiệp (`tax_code` Unique), trạng thái `verified_status` | Được tham chiếu bởi `users`, `jobs`, `applications`, `interviews` |
| 3 | `jobs` | Tin tuyển dụng | Reference → `companies`; **Embed** `company_snapshot` |
| 4 | `resumes` | CV / hồ sơ ứng viên (học vấn, kỹ năng, kinh nghiệm) | Reference → `users`; **Embed** mảng kỹ năng, kinh nghiệm |
| 5 | `applications` | Đơn ứng tuyển & lịch sử trạng thái | Reference → `jobs`, `resumes`, `users` |
| 6 | `interviews` | Lịch phỏng vấn | Reference → `applications` |
| 7 | `saved_jobs` | Tin tuyển dụng ứng viên đã lưu | Reference → `users`, `jobs` (Unique cặp) |

> Sơ đồ chi tiết: [Use Case 6 bước](docs/diagrams/use-case.md) · [Document Schema 7 Collection](docs/diagrams/schema-7-collections.md) · [JSON mẫu chuẩn](docs/schemas-sample.json). Hạ tầng CSDL: [`docker/README.md`](docker/README.md).

## 5. Thành viên nhóm

- **Giảng viên hướng dẫn:** **ThS. Trần Đức Thắng** (Khoa Công nghệ thông tin — Trường Đại học Công nghệ Giao thông Vận tải)
- **Lớp học phần:** `75DCHT21` — **Nhóm 1** (05 sinh viên)

| STT | Họ và tên | Vai trò | Nhiệm vụ chính | Đóng góp |
| :---: | --- | --- | --- | :---: |
| 1 | **Phạm Văn Thanh** | Nhóm trưởng | Kiến trúc, hạ tầng DB (Docker `rs0`), khung Backend & GitHub workflow, RBAC 2 lớp, kiểm thử Jest + Supertest, báo cáo & slide | **23%** |
| 2 | **Bùi Văn Thắng** | Thành viên | Sơ đồ 7 Collection (Embedding/Referencing), `migrate-mongo`, `$jsonSchema` (strict), Unique/Partial Unique Index, Faceted Search (`$facet`) & 2 Views thống kê | **22%** |
| 3 | **Nguyễn Hữu Trọng** | Thành viên | 3 luồng Multi-document ACID Transaction, Mongoose Hooks (chuẩn hóa không dấu & đồng bộ `company_snapshot`), 3 nhóm Index, benchmark `explain()` trên 100K–500K bản ghi (thực tế đã seed 191,001 bản ghi) & Stress Test `Promise.all()` | **22%** |
| 4 | **Nguyễn Quang Lương** | Thành viên | API CRUD (`users`, `companies`, `resumes`, `saved_jobs`), seeding 100K–500K bản ghi (thực tế 191,001 bản ghi, `@faker-js/faker`, Batch Insert), backup/restore | **16.5%** |
| 5 | **Vũ Quốc Doanh** | Thành viên | API CRUD (`jobs`, danh sách `applications`), tài liệu Swagger/Postman, giao diện React + Vite + Tailwind CSS, phụ lục & demo | **16.5%** |
| | | | **Tổng** | **100%** |

Chi tiết phân công theo tuần: xem [`docs/PHAN_CONG.md`](docs/PHAN_CONG.md).

## 6. Cấu trúc thư mục

| Mục đích | Nơi bắt đầu |
|---|---|
| Đồng bộ Gemini Web, Antigravity và người kiểm tra | [Bàn giao và prompt kiểm tra trước bảo vệ](docs/BAN_GIAO_ANTIGRAVITY.md) |
| API, nghiệp vụ, migration và kiểm thử | [Backend](backend/README.md) · [OpenAPI](backend/docs/openapi.yaml) · [Postman](docs/postman/JobUTT.postman_collection.json) |
| Giao diện và kiểm thử trình duyệt | [Frontend](frontend/README.md) · `frontend/e2e/` dùng API mô phỏng · `frontend/e2e-isolated/` dùng MongoDB tạm |
| Môi trường và sao lưu | [Docker](docker/README.md) · `scripts/` cho PowerShell và Bash · `backups/` lưu cục bộ ngoài Git |
| Tài liệu bảo vệ | [Đề cương](docs/Nhom1_DeCuongChiTiet_DT3_JobUTT.pdf) · [Báo cáo và slide](docs/reports/) · [Sơ đồ](docs/diagrams/) · [Ảnh minh họa](docs/screenshots/) · [Số đo](docs/benchmarks/) |
| Kiểm tra và triển khai | [CI](.github/workflows/checks.yml) · [Hướng dẫn môi trường](docs/DEPLOY_GUIDE.md) · [Render](render.yaml) |

Để xem danh sách tệp được quản lý theo phiên bản, chạy `git ls-files` từ gốc dự án. Xem thêm `git status --short` để nhận diện thay đổi local.

### Chạy và kiểm thử cục bộ

Xem [hướng dẫn](docs/DEPLOY_GUIDE.md) trước khi nâng cấp DB hiện có. Sau khi cài thư viện hai thư mục, chạy `npm --prefix backend run test:isolated` trên Docker hoặc `npm --prefix backend run test:fullstack` với trình duyệt. Cả hai tạo DB tạm riêng.

- Web `http://localhost:5173` · Swagger `http://localhost:5000/api/docs` · Health `http://localhost:5000/api/health`.
- Phiên bản hiện tại dùng **6 migration (`v1–v6`)**, 7 collection, **24 chỉ mục tự tạo** và **4 view**. Các mốc dưới đây là số liệu từng tuần.

## 7. Lộ trình 10 tuần

| Tuần | Nội dung chính | Đầu ra | Trạng thái |
| :---: | --- | --- | :---: |
| 1 | Khởi tạo kho mã nguồn, tài liệu quản trị, quy tắc Git, phân công | Repo GitHub, `README.md`, `CONTRIBUTING.md`, `docs/PHAN_CONG.md` | ✅ **Hoàn thành** |
| 2 | Sơ đồ Use Case 6 bước; sơ đồ Document Schema 7 Collection; JSON mẫu chuẩn; Docker MongoDB 7.0 `rs0` + 2 DB user | `docs/diagrams/`, `docs/schemas-sample.json`, `docker/`, `rs.status()` PRIMARY | ✅ **Hoàn thành** |
| 3 | Khung Backend Express + TS; `migrate-mongo`; `$jsonSchema` strict; Unique/Partial Unique Index | Backend chạy được `/api/health`, migration v1 chạy được trên `rs0` | ✅ **Hoàn thành** |
| 4 | Auth JWT & RBAC 2 lớp; đủ 7 nhóm API CRUD (`auth`, `users`, `companies`, `jobs`, `resumes`, `saved-jobs`, `applications`); Swagger UI & Postman v2.1 | API CRUD + cô lập doanh nghiệp (`403`), `/api/docs`, `JobUTT.postman_collection.json` | ✅ **Hoàn thành** |
| 5 | Migration v2 (2 Read-only Views `v_recruitment_funnel`, `v_hot_skills_stats` + `jobutt_report_ro` cho `/api/analytics`); Faceted Search (`GET /api/jobs/search` dùng `$facet`); Mongoose Hooks (chuẩn hóa `search_normalized`/`skills[]`, đồng bộ `company_snapshot` bằng `updateMany()`) | Migration v2 (2 Views RO), `/api/analytics` (`jobutt_report_ro`), Hooks & `$facet` | ✅ **Hoàn thành** |
| 6 | Module `interviews` và 3 luồng Multi-Document ACID Transaction (`session.withTransaction()` trên `rs0`: Ứng tuyển → Phỏng vấn → `HIRED`) kèm kiểm thử đồng thời (Concurrency/Rollback) | Module `interviews`, 3 luồng ACID (`POST /applications`, `POST /interviews`, `PATCH /applications/:id/hire`) & kiểm chứng Concurrency/Rollback | ✅ **Hoàn thành** |
| 7 | Seeding 191K bản ghi (`@faker-js/faker`, Batch Insert); Migration v3 (3 nhóm Index: Compound ESR, Multikey `skills[]`, Text tiếng Việt); benchmark `explain("executionStats")` Trước/Sau; Stress Test `Promise.all()` | `seed:scale` (191,001 docs / 7.50s), `docs/benchmarks/week7-explain-results.json` (6/6 `COLLSCAN → IXSCAN`, tăng tốc 3.6x–18.6x), Pass 4/4 Stress Test | ✅ **Hoàn thành** |
| 8 | Giao diện Web minh họa `React + Vite + Tailwind CSS + Axios` (tìm kiếm tiếng Việt, sidebar `$facet`, nộp CV, duyệt đơn HR, biểu đồ Views) & Bộ kiểm thử tự động `Jest + Supertest` | `frontend/` (5 phân khu, 15 trang nhận diện UTT kết nối thật 191K docs) + `backend/tests/` (4 suites / 14 test cases PASS 100%, Coverage 81.64% Stmts / 90.72% Funcs / 83.49% Lines), `docs/benchmarks/week8-jest-summary.txt` | ✅ **Hoàn thành** |
| 9 | Script sao lưu nóng (`mongodump --oplog`), diễn tập xóa nhầm Collection & khôi phục (`mongorestore --oplogReplay --drop`), lập biên bản đối chiếu & kiểm định toàn vẹn | `scripts/backup-mongo.{ps1,sh}`, `scripts/restore-mongo.{ps1,sh}`, `db:verify`, `docs/reports/JobUTT_BienBan_SaoLuu_PhucHoi_Tuan9.md` (Backup `17.06 MB` / `1.43s`, RTO `8.05s`, khôi phục 100% `191,001` docs, 7 `$jsonSchema`, 18 Indexes, 2 Views & `IXSCAN`) | ✅ **Hoàn thành** |
| 10 | Bổ sung ảnh nghiệm thu Tuần 5–9, hoàn thiện báo cáo tổng kết cuối kỳ, slide bảo vệ & kịch bản demo trực tiếp | `docs/screenshots/08–12*.png`, `docs/reports/JobUTT_BaoCao_TongKet_Nhom1.{docx,pdf}`, `docs/reports/JobUTT_Slide_BaoVe_Nhom1.pptx` (17 slide), `docs/reports/JobUTT_KichBan_Demo_BaoVe.md` (kèm 10 câu hỏi phản biện) | ✅ **Hoàn thành (10/10)** |

## 8. Quy tắc làm việc nhóm

- Nhánh `main` được **bảo vệ**, chỉ nhận merge từ `dev` khi phát hành mốc.
- Mọi tính năng phát triển trên `feature/<ten-tinh-nang>` hoặc `fix/<ten-loi>`, mở **Pull Request vào `dev`**, cần **Nhóm trưởng review** trước khi merge.
- Commit theo chuẩn **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`, `test:`).

Xem chi tiết tại [`CONTRIBUTING.md`](CONTRIBUTING.md).

---

<sub>© 2026 Nhóm 1 (Lớp 75DCHT21) — GVHD: ThS. Trần Đức Thắng — Đồ án Cơ sở dữ liệu, Trường Đại học Công nghệ Giao thông Vận tải (UTT). Phát hành theo giấy phép [MIT](LICENSE).</sub>
