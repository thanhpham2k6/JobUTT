# BIÊN BẢN DIỄN TẬP SAO LƯU NÓNG & PHỤC HỒI THẢM HỌA CSDL (TUẦN 9)

> [Hướng dẫn cài đặt và nâng cấp an toàn](../DEPLOY_GUIDE.md) · [Kết quả kiểm thử sau tuần 10](../reports/JobUTT_KiemThu_Va_NangCap.md)
> Tài liệu này ghi nhận giai đoạn thực hiện đồ án. Các số liệu và câu lệnh cũ được giữ để đối chiếu. Khi vận hành, dùng hướng dẫn cập nhật ở trên.

> **Dự án:** JobUTT — Hệ thống Tuyển dụng và Tìm việc làm trực tuyến (Đề tài 3, Nhóm 1, Lớp 75DCHT21, UTT)
> **Giảng viên hướng dẫn:** ThS. Trần Đức Thắng
> **Phụ trách chính:** Nguyễn Quang Lương, Phạm Văn Thanh (Nhóm 1 nghiệm thu)
> **Tham chiếu Đề cương:** Mục 4.4 — Sao lưu nóng (`mongodump --oplog`) & Diễn tập phục hồi thảm họa (`mongorestore --drop`)

---

## 1. Thông tin môi trường & bản sao lưu thực tế

| Hạng mục | Giá trị ghi nhận thực tế |
| --- | --- |
| **Thời gian diễn tập** | `15/12/2026` (`18:28:27 – 18:31:42` GMT+7 / `11:28:27Z – 11:31:42Z` UTC) |
| **Hệ QTCSDL** | MongoDB `7.0` — Replica Set `rs0` (Container Docker `jobutt-mongo-rs0`, trạng thái `healthy`, node `PRIMARY`) |
| **Cơ sở dữ liệu mục tiêu** | `jobutt_db` (7 Collection nghiệp vụ + 2 Read-only Views + 18 Custom Indexes + `changelog` 3 migrations) |
| **Tài khoản thực thi backup/restore** | `admin` (`--authenticationDatabase=admin`, quyền `root` đọc được `local.oplog.rs`) |
| **File sao lưu tạo ra** | `backups/jobutt_backup_20261215_182852.archive.gz` *(thư mục `backups/` nằm trong `.gitignore`)* |
| **Dung lượng nén (`.archive.gz`)** | **17.06 MB** (`17,892,971 bytes`) |
| **Thời gian sao lưu nóng** | **1.43 giây** (đã chụp kèm `1 oplog entry` nhất quán điểm thời gian) |
| **Kịch bản thảm họa giả lập** | Xóa nhầm (`drop()`) đồng thời 2 Collection trọng yếu: **`jobs`** (`40,000` bản ghi) và **`applications`** (`60,000` bản ghi) |
| **Thời gian phục hồi (RTO)** | **8.05 giây** (`191,004` document khôi phục thành công gồm `191,001` bản ghi 7 bảng + `3` bản ghi `changelog`, `0` lỗi) |
| **Mất mát dữ liệu (RPO)** | **0 bản ghi** (100% nguyên vẹn dữ liệu, `$jsonSchema`, Index, Views, RBAC & Migration history) |

---

## 2. Quy trình & Câu lệnh thực thi thực tế

### Bước A — Ghi nhận hiện trạng trước sự cố
```powershell
npm --prefix backend run db:verify
```
- Xác nhận trước sự cố: `7/7 Collections`, **`191,001` bản ghi**, `7/7 $jsonSchema strict/error`, `18/18 Custom Indexes`, `2/2 Read-only Views`, tài khoản `admin@jobutt.edu.vn` (`ADMIN/ACTIVE`), 2 DB users hoạt động chuẩn RBAC Lớp 2, truy vấn Q1 trên `jobs` dùng `IXSCAN` (`docsExamined=20`, `3 ms`).

### Bước B — Sao lưu nóng (`mongodump --oplog`)
```powershell
powershell -ExecutionPolicy Bypass -File scripts/backup-mongo.ps1
```
Lệnh lõi chạy trong container `jobutt-mongo-rs0`:
```bash
mongodump \
  --username=admin \
  --password=AdminPassword123 \
  --authenticationDatabase=admin \
  --oplog \
  --gzip \
  --archive=/tmp/jobutt_backup_20261215_182852.archive.gz
```
> **Lưu ý kỹ thuật:** Không truyền cờ `--db` khi bật `--oplog` vì `mongodump` yêu cầu sao lưu toàn cụm để gắn đúng nhật ký `local.oplog.rs` đảm bảo tính nhất quán point-in-time khi có giao dịch ghi song song.

### Bước C — Giả lập thảm họa xóa nhầm 2 Collection (`jobs` & `applications`)
```powershell
docker exec jobutt-mongo-rs0 mongosh -u admin -p AdminPassword123 --authenticationDatabase admin --quiet jobutt_db --eval "print('drop jobs:', db.jobs.drop()); print('drop applications:', db.applications.drop());"
npm --prefix backend run db:verify -- --allow-degraded
```
- Kết quả xác nhận mất mát: `drop jobs: true`, `drop applications: true`; `jobutt_db` chỉ còn `5/7 Collections`, **`91,001` bản ghi** (mất **100,000 bản ghi**), mất `2` bộ `$jsonSchema strict` và `9` Custom Indexes; 2 Views thống kê trả về `0` dòng do mất nguồn dữ liệu gốc.

### Bước D — Khôi phục nguyên trạng (`mongorestore --oplogReplay --drop`)
```powershell
powershell -ExecutionPolicy Bypass -File scripts/restore-mongo.ps1 -ArchivePath backups/jobutt_backup_20261215_182852.archive.gz
```
Lệnh lõi chạy trong container `jobutt-mongo-rs0`:
```bash
mongorestore \
  --username=admin \
  --password=AdminPassword123 \
  --authenticationDatabase=admin \
  --oplogReplay \
  --drop \
  --gzip \
  --archive=/tmp/restore_20261215_183117.archive.gz
```
> **Ghi nhận kỹ thuật thực tế trên MongoDB 7.0:** Công cụ `mongorestore` không cho phép kết hợp đồng thời `--oplogReplay` với `--nsInclude` (`cannot use --oplogReplay with includes specified`). Khi chạy mặc định `--oplogReplay --drop --gzip --archive=...` (không truyền `--restoreDbUsersAndRoles`), `mongorestore` tự động bỏ qua `local.*`, `config.*` và không ghi đè `admin.system.users`/`admin.system.roles` — vừa bảo toàn cấu hình Replica Set `rs0` & RBAC Lớp 2, vừa tái tạo toàn bộ `jobutt_db` (dữ liệu, `$jsonSchema`, 18 Index, 2 Views, `changelog`) và phát lại `oplog` an toàn. Ngoài ra, script `restore-mongo.ps1`/`.sh` vẫn hỗ trợ tùy chọn `-Namespace` (`--drop --nsInclude=...`) khi cần khôi phục cục bộ riêng 1 collection mà không replay oplog.

### Bước E — Đối chiếu toàn vẹn sau khôi phục
```powershell
npm --prefix backend run db:verify
npm --prefix backend run migrate:status
```

---

## 3. Bảng đối chiếu 3 giai đoạn (Trước sự cố | Trong sự cố | Sau khi khôi phục)

### 3.1. Số lượng bản ghi theo 7 Collection

| Collection / Hạng mục | Trước sự cố (Bước A) | Trong sự cố sau `drop()` (Bước C) | Sau khi khôi phục (Bước E) | Đánh giá |
| --- | :---: | :---: | :---: | :---: |
| `companies` | `1,000` | `1,000` | `1,000` | ✅ Khớp 100% |
| `users` | `25,001` | `25,001` | `25,001` | ✅ Khớp 100% |
| `resumes` | `30,000` | `30,000` | `30,000` | ✅ Khớp 100% |
| **`jobs`** *(bị xóa giả lập)* | **`40,000`** | **`0` (MẤT)** | **`40,000`** | ✅ Khôi phục 100% |
| **`applications`** *(bị xóa giả lập)* | **`60,000`** | **`0` (MẤT)** | **`60,000`** | ✅ Khôi phục 100% |
| `saved_jobs` | `25,000` | `25,000` | `25,000` | ✅ Khớp 100% |
| `interviews` | `10,000` | `10,000` | `10,000` | ✅ Khớp 100% |
| **Tổng số bản ghi (7 bảng)** | **`191,001`** | **`91,001` (-100,000)** | **`191,001`** | ✅ **Khớp 100% (RPO = 0)** |

### 3.2. Siêu dữ liệu CSDL (`$jsonSchema`, Index, Views, RBAC & Hiệu năng `explain()`)

| Tiêu chí kiểm định | Trước sự cố (Bước A) | Trong sự cố (Bước C) | Sau khi khôi phục (Bước E) | Đánh giá |
| --- | --- | --- | --- | :---: |
| Số Collection tồn tại | `7 / 7` | `5 / 7` (mất `jobs`, `applications`) | `7 / 7` | ✅ Đạt |
| `$jsonSchema` (`strict / error`) | `7 / 7` | `5 / 7` (mất 2 validator) | `7 / 7` | ✅ Đạt |
| Custom Indexes (6 UQ/PUQ + 12 Perf) | `18 / 18` | `9 / 18` (mất 5 trên `jobs`, 4 trên `applications`) | `18 / 18` | ✅ Đạt |
| Read-only Views (`v_recruitment_funnel`, `v_hot_skills_stats`) | `2 / 2` (có dữ liệu) | `2 / 2` (trả về `0` dòng) | `2 / 2` (có đầy đủ dữ liệu) | ✅ Đạt |
| Tài khoản `admin@jobutt.edu.vn` | `ADMIN / ACTIVE` | `ADMIN / ACTIVE` | `ADMIN / ACTIVE` | ✅ Đạt |
| RBAC Lớp 2 (`jobutt_app_rw`) | Kết nối & đọc OK | Kết nối & đọc OK | Kết nối & đọc OK | ✅ Đạt |
| RBAC Lớp 2 (`jobutt_report_ro`) | Đọc 2 Views OK · Chặn `users` (`code: 13`) | Views rỗng (`0` dòng) · Chặn `users` (`code: 13`) | Đọc 2 Views OK · Chặn `users` (`code: 13`) | ✅ Đạt |
| `explain("executionStats")` Q1 trên `jobs` | `LIMIT -> FETCH -> IXSCAN` (`idx_jobs_status_snapshot_city_mode_created`, `docsExamined=20`, `3 ms`) | Không thực thi được (`jobs` bị xóa) | `LIMIT -> FETCH -> IXSCAN` (`idx_jobs_status_snapshot_city_mode_created`, `docsExamined=20`, `0 ms`) | ✅ Đạt |
| Thời gian phục hồi (**RTO**) | — | — | **8.05 giây** | ✅ Đạt |

---

## 4. Danh sách 18 Custom Indexes đã xác nhận nguyên vẹn sau phục hồi

- **`companies` (1):** `uq_companies_tax_code`
- **`users` (1):** `uq_users_email`
- **`resumes` (2):** `idx_resumes_candidate_default`, `idx_resumes_skills_created`
- **`jobs` (5):** `idx_jobs_company_status_created`, `idx_jobs_skills_status_created`, `idx_jobs_status_location_city_mode_created`, `idx_jobs_status_snapshot_city_mode_created`, `idx_jobs_text_search`
- **`applications` (4):** `idx_applications_candidate_created`, `idx_applications_company_status_created`, `idx_applications_job_status`, `uq_applications_candidate_job`
- **`saved_jobs` (1):** `uq_saved_jobs_candidate_job`
- **`interviews` (4):** `idx_interviews_candidate_date`, `idx_interviews_company_status_date`, `puq_interviews_candidate_slot`, `puq_interviews_interviewer_slot`

---

## 5. Kết luận nghiệm thu Tuần 9

Kịch bản sao lưu nóng (`mongodump --oplog`) và diễn tập phục hồi thảm họa (`mongorestore --oplogReplay --drop`) trên tập dữ liệu thực tế **191,001 bản ghi** đã **ĐẠT 100%** mọi tiêu chí đề ra trong Đề cương:

1. Sao lưu trực tuyến nhanh gọn (**1.43 giây**, file nén **17.06 MB**) mà không cần dừng MongoDB hay gián đoạn ứng dụng.
2. Phục hồi toàn vẹn **100,000 bản ghi** bị xóa nhầm ở `jobs` và `applications` chỉ trong **8.05 giây (RTO)** với **RPO = 0**, tái tạo đầy đủ `7/7 $jsonSchema strict`, `18/18 Custom Indexes`, `2/2 Read-only Views` và lịch sử `migrate-mongo`.
3. Cơ chế phân quyền RBAC Lớp 2 (`jobutt_app_rw`, `jobutt_report_ro` bị chặn `code: 13` trên bảng gốc) và hiệu năng truy vấn `IXSCAN` trên `jobs` hoạt động nguyên vẹn ngay sau khi khôi phục.
