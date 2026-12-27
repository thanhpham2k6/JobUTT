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

```text
JobUTT/
├── .github/
│   ├── workflows/checks.yml       # CI tự động: build, typecheck (src + tests + e2e), Playwright & fullstack cô lập
│   └── pull_request_template.md   # Mẫu Pull Request
├── backend/                       # API Node.js + Express + TypeScript + Zod + Mongoose (28 paths / 39 ops)
│   ├── docs/openapi.yaml          # Đặc tả OpenAPI 3.0.3 cho Swagger UI (/api/docs)
│   ├── migrations/                # migrate-mongo v1–v5 (7 bảng + $jsonSchema + 23 custom indexes + 4 read-only views)
│   ├── src/
│   │   ├── config/                # env.ts (Zod), db.ts (jobutt_app_rw + reportConnection jobutt_report_ro)
│   │   ├── middlewares/           # JWT/RBAC 2 lớp, rate-limit, Zod validation, Global Error Handler
│   │   ├── models/                # 7 Mongoose Model TypeScript + Hooks chuẩn hóa & đồng bộ company_snapshot
│   │   ├── modules/               # 9 module API (auth + email verify, users, companies, jobs, resumes, saved-jobs, applications, interviews, analytics)
│   │   ├── scripts/               # run-isolated.cjs, seed-admin.ts, seed-scale.ts, verify-db-integrity.ts, benchmark-explain.ts, stress-test.ts
│   │   └── utils/                 # app-error.ts, database-target.ts, mailer.ts, normalize.ts, pagination.ts, slot.ts, transaction.ts, workflow.ts
│   ├── tests/                     # Bộ kiểm thử tích hợp Jest + Supertest (7 suites / 41 test cases)
│   ├── .env.example               # Mẫu biến môi trường (MONGO_*_URI, JWT_SECRET, SMTP_*, FRONTEND_URL)
│   ├── .vercelignore              # Chặn .env, tests, coverage khi deploy trực tiếp từ backend/
│   ├── jest.config.ts             # Cấu hình Jest + ts-jest & coverage (node, timeout 30s)
│   ├── migrate-mongo-config.js    # Cấu hình migrate-mongo (dùng MONGO_ADMIN_URI)
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.tests.json        # Kiểm tra kiểu TypeScript cho src/** và tests/**
│   ├── vercel.json                # Cấu hình Express serverless cho Vercel
│   └── README.md                  # Hướng dẫn cài đặt, migrate v1–v5, seed, benchmark, Jest và stress test
├── docker/
│   ├── docker-compose.yml         # MongoDB 7.0 Replica Set rs0 + healthcheck tự rs.initiate()
│   ├── init-users.js              # 2 tài khoản kỹ thuật: jobutt_app_rw, jobutt_report_ro
│   └── README.md                  # Hướng dẫn chạy, chuỗi kết nối, lệnh kiểm chứng
├── docs/
│   ├── benchmarks/
│   │   ├── week7-explain-results.json       # Kết quả benchmark .explain("executionStats") Trước/Sau (191K docs)
│   │   ├── week8-jest-summary.txt           # Tóm tắt kết quả & bảng Coverage bộ test Jest Tuần 8
│   │   └── regression-*                     # Kết quả kiểm thử hồi quy sau nâng cấp v4–v5
│   ├── diagrams/
│   │   ├── svg/                             # 5 sơ đồ vector SVG (Use Case, ERD, 2 Sequence, Architecture)
│   │   ├── JobUTT_Bo_So_Do_Thiet_Ke_A4.pdf  # Bộ 5 sơ đồ thiết kế chuẩn in A4 (7 trang)
│   │   ├── use-case.md                      # Sơ đồ Use Case 6 bước + bảng quyền hạn
│   │   └── schema-7-collections.md          # Sơ đồ Document Schema 7 Collection
│   ├── postman/
│   │   └── JobUTT.postman_collection.json   # Postman Collection v2.1 (9 folders, 49 requests)
│   ├── reports/
│   │   ├── JobUTT_BaoCao_TienDo_Tuan1_4_Nhom1.docx   # Báo cáo sơ kết tiến độ Tuần 1–4
│   │   ├── JobUTT_BienBan_SaoLuu_PhucHoi_Tuan9.md    # Biên bản diễn tập sao lưu nóng & khôi phục thảm họa Tuần 9
│   │   ├── JobUTT_KiemThu_Va_NangCap.md              # Báo cáo kiểm thử, nâng cấp v4–v5 và thay đổi nghiệp vụ
│   │   ├── JobUTT_BaoCao_TongKet_Nhom1.docx          # Báo cáo tổng kết cuối kỳ (5 Chương + 3 Phụ lục, 18 bảng, 16 hình)
│   │   ├── JobUTT_BaoCao_TongKet_Nhom1.pdf           # Bản PDF xuất từ Báo cáo tổng kết cuối kỳ (đã cập nhật Mục lục)
│   │   ├── JobUTT_Slide_BaoVe_Nhom1.pptx             # Bộ 17 Slide bảo vệ đồ án (tông Cam – Tím than UTT, 16:9)
│   │   └── JobUTT_KichBan_Demo_BaoVe.md              # Kịch bản Demo trực tiếp 10–12 phút & 10 câu hỏi phản biện
│   ├── screenshots/               # 12 ảnh chụp & biểu đồ nghiệm thu (Tuần 3–10) cho Phụ lục A–C
│   ├── BAN_GIAO_ANTIGRAVITY.md    # Tài liệu bàn giao kiểm thử & vận hành độc lập
│   ├── DEPLOY_GUIDE.md            # Hướng dẫn nâng cấp và triển khai (MongoDB Atlas + Render + Vercel)
│   ├── Nhom1_DeCuongChiTiet_DT3_JobUTT.pdf   # Đề cương chi tiết
│   ├── PHAN_CONG.md               # Bảng phân công & kế hoạch 10 tuần
│   └── schemas-sample.json        # JSON mẫu chuẩn 7 Collection (hợp đồng dữ liệu)
├── frontend/                      # Giao diện Web React + Vite + Tailwind CSS + Axios (:5173, nhận diện UTT)
│   ├── e2e/                       # Kịch bản Playwright E2E với API mô phỏng (14 tests)
│   ├── e2e-isolated/              # Kịch bản Playwright E2E toàn ngăn xếp trên MongoDB tạm cô lập (1 fullstack test)
│   ├── public/                    # Logo JobUTT, favicon, 7 logo doanh nghiệp & họa tiết SVG Trống đồng / Tàu cao tốc
│   ├── src/
│   │   ├── api/                   # axiosClient.ts (JWT + error normalizer), services.ts
│   │   ├── components/            # Navbar, Footer, CompanyLogo, EmailVerificationBanner, HrCompanyRequiredNotice, ResumePreview, PaginationBar, ProtectedRoute
│   │   ├── context/               # AuthContext, ToastContext
│   │   ├── hooks/                 # useApplicationList, useResendVerification
│   │   ├── pages/                 # 15 trang: HomeSearch, JobDetail, Login/Register/VerifyEmail, Analytics, Admin, candidate/, hr/
│   │   ├── types/                 # Hợp đồng kiểu dữ liệu snake_case khớp 100% Backend
│   │   └── utils/                 # format.ts (tiền VND, ngày tiếng Việt, badge trạng thái), application.ts
│   ├── .env.example               # Mẫu biến môi trường (VITE_API_BASE_URL=/api)
│   ├── playwright.config.ts       # Cấu hình Playwright E2E mô phỏng
│   ├── playwright.isolated.config.ts # Cấu hình Playwright E2E fullstack cô lập
│   ├── tsconfig.e2e.json          # Kiểm tra kiểu TypeScript cho src, e2e & e2e-isolated
│   ├── vercel.json                # Cấu hình SPA rewrite & cache tĩnh cho Vercel
│   ├── vite.config.ts             # Proxy /api -> http://localhost:5000
│   └── README.md                  # Hướng dẫn cài đặt, cấu trúc và tài khoản demo
├── scripts/                       # Script vận hành sao lưu nóng & khôi phục CSDL (Tuần 9)
│   ├── backup-mongo.ps1           # Sao lưu nóng mongodump --oplog --gzip (Windows PowerShell)
│   ├── backup-mongo.sh            # Sao lưu nóng mongodump --oplog --gzip (Linux/macOS)
│   ├── restore-mongo.ps1          # Khôi phục nguyên trạng mongorestore --oplogReplay --drop (Windows)
│   └── restore-mongo.sh           # Khôi phục nguyên trạng mongorestore --oplogReplay --drop (Linux/macOS)
├── .editorconfig                  # Chuẩn định dạng mã nguồn (UTF-8, LF, 2 spaces)
├── .gitattributes                 # Chuẩn hóa xuống dòng LF
├── .gitignore
├── .nvmrc                         # Khóa phiên bản Node.js (v22 LTS)
├── .vercelignore                  # Chặn tài liệu/backups khi deploy Vercel từ gốc repo
├── CONTRIBUTING.md                # Quy tắc nhánh, commit, Pull Request
├── LICENSE                        # Giấy phép mã nguồn mở MIT
├── render.yaml                    # Blueprint triển khai Backend lên Render.com
└── README.md
```

### Chạy và kiểm thử cục bộ

Xem [hướng dẫn](docs/DEPLOY_GUIDE.md) trước khi nâng cấp DB hiện có. Sau khi cài thư viện hai thư mục, chạy `npm --prefix backend run test:isolated` trên Docker hoặc `npm --prefix backend run test:fullstack` với trình duyệt. Cả hai tạo DB tạm riêng.

- Web `http://localhost:5173` · Swagger `http://localhost:5000/api/docs` · Health `http://localhost:5000/api/health`.
- Phiên bản hiện tại dùng 5 migration, 7 collection, 23 chỉ mục tự tạo và 4 view. Các mốc dưới đây là số liệu từng tuần.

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
