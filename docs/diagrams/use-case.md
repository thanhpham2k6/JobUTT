# Sơ đồ Use Case — Quy trình nghiệp vụ 6 bước JobUTT

> Đầu ra Tuần 2 · Nhóm 1 (Lớp 75DCHT21 — GVHD: ThS. Trần Đức Thắng) · Người phụ trách: Bùi Văn Thắng, Phạm Văn Thanh
> Xuất ảnh chèn báo cáo: dán khối Mermaid vào https://mermaid.live → **Actions → PNG/SVG**, lưu vào `docs/diagrams/use-case.png`.

---

## 1. Tác nhân

| Tác nhân | Mô tả |
| --- | --- |
| `CANDIDATE` | Ứng viên (sinh viên, người tìm việc) — tìm việc, quản lý CV, ứng tuyển |
| `HR` | Nhân sự tuyển dụng của doanh nghiệp — đăng ký công ty, đăng tin, xử lý đơn, phỏng vấn, chốt tuyển |
| `ADMIN` | Quản trị viên hệ thống — kiểm duyệt doanh nghiệp, quản lý tài khoản, xem thống kê |

## 2. Sơ đồ Use Case tổng quát (tác nhân – chức năng)

```mermaid
flowchart LR
    HR(["👤 HR"])
    ADMIN(["👤 ADMIN"])
    CAND(["👤 CANDIDATE"])

    subgraph SYS["Hệ thống JobUTT"]
        direction TB
        UC1a["UC1a. Đăng ký công ty theo tax_code"]
        UC1b["UC1b. Kiểm duyệt verified_status"]
        UC2["UC2. Đăng tin tuyển dụng"]
        UC3["UC3. Tìm kiếm tiếng Việt & lọc đa tiêu chí ($facet)"]
        UC3b["UC3b. Lưu tin (saved_jobs)"]
        UC4a["UC4a. Quản lý CV (resumes)"]
        UC4["UC4. Ứng tuyển CV"]
        UC5["UC5. Xếp lịch phỏng vấn"]
        UC6["UC6. Chốt tuyển dụng HIRED"]
        UCX["Xem thống kê (Views)"]
        UCL["Khóa / mở tài khoản"]
    end

    HR --- UC1a
    HR --- UC2
    HR --- UC5
    HR --- UC6
    ADMIN --- UC1b
    ADMIN --- UCX
    ADMIN --- UCL
    CAND --- UC3
    CAND --- UC3b
    CAND --- UC4a
    CAND --- UC4

    UC1a -. "«precede»" .-> UC1b
    UC1b -. "«precede» chỉ VERIFIED mới đăng tin" .-> UC2
    UC4 -. "«include»" .-> UC4a
    UC5 -. "«extend»" .-> UC4
    UC6 -. "«extend»" .-> UC5
```

## 3. Luồng nghiệp vụ khép kín 6 bước

```mermaid
flowchart TD
    S1["<b>Bước 1 — Xác thực doanh nghiệp</b><br/>HR đăng ký companies theo tax_code (Unique)<br/>ADMIN duyệt verified_status: PENDING → VERIFIED / REJECTED"]
    S2["<b>Bước 2 — Đăng tin tuyển dụng</b><br/>HR tạo jobs: skills[], salary_range, work_mode,<br/>hiring_quota, max_applications, deadline<br/>Hook ghi company_snapshot + search_normalized"]
    S3["<b>Bước 3 — Tìm kiếm & lọc</b><br/>CANDIDATE tìm tiếng Việt không dấu<br/>Faceted Search $facet: kỹ năng, thành phố, mức lương, work_mode"]
    S4["<b>Bước 4 — Ứng tuyển CV</b><br/>CANDIDATE nộp CV vào applications<br/>Compound Unique chặn nộp trùng · ACID tăng applied_count"]
    S5["<b>Bước 5 — Xếp lịch phỏng vấn</b><br/>HR tạo interviews (SCHEDULED)<br/>Partial Unique chặn trùng ca HR & ứng viên"]
    S6["<b>Bước 6 — Chốt HIRED</b><br/>ACID: applications.status = HIRED, tăng hired_count<br/>Đủ hiring_quota → jobs.status = CLOSED"]

    S1 --> S2 --> S3 --> S4 --> S5 --> S6
    S1 -- "REJECTED" --> X1["Không được đăng tin"]
    S4 -- "applied_count ≥ max_applications<br/>hoặc quá deadline" --> X2["Từ chối nộp đơn"]
    S5 -- "FAIL" --> X3["applications.status = REJECTED"]
```

### Đặc tả ngắn từng bước

| Bước | Tác nhân | Dữ liệu tác động | Ràng buộc / Kỹ thuật CSDL |
| :---: | --- | --- | --- |
| 1 | `HR` → `ADMIN` | `companies`, `users.company_id` | `tax_code` **Unique**; `verified_status ∈ {PENDING, VERIFIED, REJECTED}` (`$jsonSchema`) |
| 2 | `HR` | `jobs` | Chỉ công ty `VERIFIED`; `hiring_quota ≥ 1`, `max_applications ≥ 1`; nhúng `company_snapshot`, `skills[]`, `salary_range`, `location` |
| 3 | `CANDIDATE` | `jobs` (đọc), `saved_jobs` | `search_normalized` không dấu; `$facet` một lần truy vấn trả về kết quả + bộ đếm theo nhóm; Compound Index |
| 4 | `CANDIDATE` | `applications`, `jobs.applied_count` | **Compound Unique** `{candidate_id, job_id}`; **Transaction #1**: insert đơn + `$inc applied_count` có điều kiện `applied_count < max_applications` |
| 5 | `HR` | `interviews`, `applications.status` | **2 Partial Unique** (`status: "SCHEDULED"`) theo HR & ứng viên; **Transaction #2**: tạo lịch + chuyển đơn sang `INTERVIEW` |
| 6 | `HR` | `applications`, `jobs.hired_count`, `jobs.status` | **Transaction #3**: đơn → `HIRED` + `$inc hired_count`; nếu `hired_count = hiring_quota` → `jobs.status = "CLOSED"` |

## 4. Quyền hạn tác nhân nghiệp vụ (RBAC lớp 1 — tầng API)

| Chức năng | `CANDIDATE` | `HR` | `ADMIN` |
| --- | :---: | :---: | :---: |
| Đăng ký / cập nhật hồ sơ công ty | — | ✅ (công ty của mình) | ✅ |
| Kiểm duyệt `verified_status` | — | — | ✅ |
| Tạo / sửa / đóng tin tuyển dụng | — | ✅ (công ty `VERIFIED`) | ✅ (ẩn tin vi phạm) |
| Tìm kiếm & lọc việc làm | ✅ | ✅ | ✅ |
| Lưu tin (`saved_jobs`) | ✅ | — | — |
| Quản lý CV (`resumes`) | ✅ (của mình) | 👁️ (CV đã nộp vào tin của mình) | 👁️ |
| Ứng tuyển / rút đơn | ✅ | — | — |
| Đổi trạng thái đơn, xếp lịch phỏng vấn | — | ✅ | — |
| Chốt `HIRED` | — | ✅ | — |
| Khóa / mở tài khoản (`users.status`) | — | — | ✅ |
| Xem thống kê (Views) | — | ✅ (công ty mình) | ✅ |

## 5. Tài khoản kỹ thuật MongoDB (RBAC lớp 2 — tầng CSDL)

| Tài khoản | Database | Role | Quyền | Dùng cho |
| --- | --- | --- | --- | --- |
| `admin` | `admin` | `root` | Toàn quyền | Chỉ quản trị hạ tầng, **không** dùng trong ứng dụng |
| `jobutt_app_rw` | `jobutt_db` | `readWrite` | Đọc / ghi mọi collection của `jobutt_db` | Backend Express (chuỗi kết nối ứng dụng) |
| `jobutt_report_ro` | `jobutt_db` | `readJobuttViewsOnly` (custom) | Chỉ `find` trên `v_recruitment_funnel`, `v_hot_skills_stats` | Báo cáo / BI, **không** đọc được bảng gốc, **không** ghi |
