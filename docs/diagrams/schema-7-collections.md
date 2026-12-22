# Sơ đồ Document Schema — 7 Collection JobUTT

> Đầu ra Tuần 2 · Nhóm 1 (Lớp 75DCHT21 — GVHD: ThS. Trần Đức Thắng) · Người phụ trách: Bùi Văn Thắng
> Quy ước: tên trường `snake_case`, thời gian lưu kiểu `Date` (UTC), tiền tệ mặc định `VND`.
> Ký hiệu trong sơ đồ: **PK** khóa chính · **FK** tham chiếu (Referencing) · **UK** Unique · chú thích `EMBEDDED` = trường nhúng · `PARTIAL UNIQUE` = Unique có điều kiện.
> Dữ liệu mẫu tương ứng (hợp đồng dữ liệu cho Tuần 3–4): [`../schemas-sample.json`](../schemas-sample.json) — định dạng **MongoDB Extended JSON v2** (`{"$oid": ...}`, `{"$date": ...}`), đọc được bằng `EJSON.parse` hoặc tách từng mảng để `mongoimport --jsonArray`.

---

## 1. Sơ đồ quan hệ (Mermaid `erDiagram`)

```mermaid
erDiagram
    companies ||--o{ users : "company_id (HR thuộc công ty)"
    companies ||--o{ jobs : "company_snapshot.company_id"
    users ||--o{ jobs : "created_by"
    users ||--o{ resumes : "candidate_id"
    users ||--o{ applications : "candidate_id"
    jobs ||--o{ applications : "job_id"
    resumes ||--o{ applications : "resume_id"
    companies ||--o{ applications : "company_id"
    applications ||--o{ interviews : "application_id"
    jobs ||--o{ interviews : "job_id"
    companies ||--o{ interviews : "company_id"
    users ||--o{ interviews : "interviewer_id"
    users ||--o{ interviews : "candidate_id"
    users ||--o{ saved_jobs : "candidate_id"
    jobs ||--o{ saved_jobs : "job_id"

    users {
        ObjectId _id PK
        string email UK "UNIQUE"
        string password_hash
        string full_name
        string role "CANDIDATE | HR | ADMIN"
        string status "ACTIVE | LOCKED"
        ObjectId company_id FK "ref companies, chi HR"
        date created_at
        date updated_at
    }

    companies {
        ObjectId _id PK
        string tax_code UK "UNIQUE"
        string name
        string logo_url
        string size
        string address
        string city
        string description
        string verified_status "PENDING | VERIFIED | REJECTED"
        date created_at
        date updated_at
    }

    jobs {
        ObjectId _id PK
        string title
        string description
        string search_normalized "khong dau, sinh boi Hook"
        object company_snapshot "EMBEDDED company_id, name, logo_url, city"
        array skills "EMBEDDED string array, duoi 15 phan tu"
        object salary_range "EMBEDDED min, max, currency"
        object location "EMBEDDED city, address"
        string work_mode "ONSITE | HYBRID | REMOTE"
        int hiring_quota "lon hon hoac bang 1"
        int max_applications "lon hon hoac bang 1"
        int applied_count "lon hon hoac bang 0"
        int hired_count "lon hon hoac bang 0"
        date deadline
        string status "DRAFT | OPEN | CLOSED | EXPIRED"
        ObjectId created_by FK "ref users (HR)"
        date created_at
        date updated_at
    }

    resumes {
        ObjectId _id PK
        ObjectId candidate_id FK "ref users"
        string title
        string summary
        string search_normalized "khong dau"
        array skills "EMBEDDED string array"
        array experiences "EMBEDDED company, position, from, to, description"
        array educations "EMBEDDED school, major, from, to, gpa"
        bool is_default
        date created_at
        date updated_at
    }

    applications {
        ObjectId _id PK
        ObjectId candidate_id FK "COMPOUND UNIQUE voi job_id"
        ObjectId job_id FK "COMPOUND UNIQUE voi candidate_id"
        ObjectId resume_id FK "ref resumes"
        ObjectId company_id FK "ref companies"
        string cover_letter
        string status "APPLIED | SCREENING | INTERVIEW | OFFER | HIRED | REJECTED | WITHDRAWN"
        array status_history "EMBEDDED status, changed_by, note, changed_at"
        date created_at
        date updated_at
    }

    interviews {
        ObjectId _id PK
        ObjectId application_id FK "ref applications"
        ObjectId job_id FK "ref jobs"
        ObjectId company_id FK "ref companies"
        ObjectId interviewer_id FK "PARTIAL UNIQUE 1 khi SCHEDULED"
        ObjectId candidate_id FK "PARTIAL UNIQUE 2 khi SCHEDULED"
        date interview_date "thuoc ca 2 PARTIAL UNIQUE"
        string time_slot "thuoc ca 2 PARTIAL UNIQUE, VD 09:00-10:00"
        string mode "ONLINE | OFFLINE"
        string location_or_link
        string result "PENDING | PASS | FAIL"
        string notes
        string status "SCHEDULED | COMPLETED | CANCELLED"
        date created_at
        date updated_at
    }

    saved_jobs {
        ObjectId _id PK
        ObjectId candidate_id FK "COMPOUND UNIQUE voi job_id"
        ObjectId job_id FK "COMPOUND UNIQUE voi candidate_id"
        date created_at
    }
```

> Ghi chú: chú thích thuộc tính trong `erDiagram` được viết không dấu và tránh ký tự `{ } ≥` để tương thích với nhiều trình render Mermaid (GitHub, mermaid.live, VS Code). Đặc tả đầy đủ xem các bảng bên dưới.

## 2. Danh mục ràng buộc Unique / Partial Unique

| Collection | Index | Loại | Mục đích nghiệp vụ |
| --- | --- | --- | --- |
| `users` | `{ email: 1 }` | **Unique** | Mỗi email chỉ một tài khoản |
| `companies` | `{ tax_code: 1 }` | **Unique** | Mỗi mã số thuế chỉ đăng ký một doanh nghiệp (Bước 1) |
| `applications` | `{ candidate_id: 1, job_id: 1 }` | **Compound Unique** | Chặn ứng viên nộp trùng một tin (Bước 4) |
| `interviews` | `{ interviewer_id: 1, interview_date: 1, time_slot: 1 }` + `partialFilterExpression: { status: "SCHEDULED" }` | **Partial Unique** | Chặn HR bị xếp 2 lịch cùng ca (Bước 5) |
| `interviews` | `{ candidate_id: 1, interview_date: 1, time_slot: 1 }` + `partialFilterExpression: { status: "SCHEDULED" }` | **Partial Unique** | Chặn ứng viên bị xếp 2 lịch cùng ca (Bước 5) |
| `saved_jobs` | `{ candidate_id: 1, job_id: 1 }` | **Compound Unique** | Một tin chỉ lưu một lần |

> Partial Unique chỉ áp dụng cho lịch `SCHEDULED`: lịch đã `CANCELLED` / `COMPLETED` không chiếm ca, cho phép xếp lại cùng khung giờ.

## 3. Danh mục trường nhúng (Embedded)

| Collection | Trường nhúng | Cấu trúc | Lý do |
| --- | --- | --- | --- |
| `jobs` | `company_snapshot` | `{ company_id, name, logo_url, city }` | **Extended Reference** — hiển thị danh sách tin & `$facet` không cần `$lookup` sang `companies` |
| `jobs` | `skills[]` | `string[]` (< 15 phần tử) | Lọc / facet theo kỹ năng trực tiếp, Multikey Index |
| `jobs` | `salary_range` | `{ min, max, currency }` | Luôn đọc cùng tin, dùng cho `$bucket` mức lương |
| `jobs` | `location` | `{ city, address }` | Lọc theo thành phố |
| `resumes` | `skills[]`, `experiences[]`, `educations[]` | mảng nhỏ, có giới hạn | Thuộc về CV, luôn đọc/ghi cùng CV |
| `applications` | `status_history[]` | `{ status, changed_by, note, changed_at }` | Vòng đời đơn hữu hạn (≤ 7 trạng thái), lưu vết kiểm toán |

## 4. So sánh chiến lược Nhúng (Embedding) và Tham chiếu (Referencing)

| Tiêu chí | Nhúng (Embedding) | Tham chiếu (Referencing) |
| --- | --- | --- |
| **Áp dụng tại** | `jobs.company_snapshot`, `jobs.skills[]`, `jobs.salary_range`, `jobs.location`, `resumes.experiences[]/educations[]/skills[]`, `applications.status_history[]` | Tách riêng `applications`, `interviews`, `resumes`, `jobs`, `saved_jobs`; liên kết bằng `ObjectId` |
| **Mẫu thiết kế** | Extended Reference (`company_snapshot`), Subset / mảng nhỏ có giới hạn (< 15 phần tử) | One-to-Many / Many-to-Many qua collection trung gian |
| **Lợi ích chính** | Một lần đọc lấy đủ dữ liệu hiển thị; `$facet` trên `jobs` **không cần `$lookup`** → nhanh trên 500K bản ghi | Tránh **Unbounded Array** (một tin hot có thể nhận hàng nghìn đơn) chạm trần **16MB BSON**; đặt được **Unique / Partial Unique Index** trên từng đơn, từng lịch |
| **Đánh đổi** | Dữ liệu trùng lặp → phải đồng bộ khi `companies` đổi tên/logo (Mongoose Hook đồng bộ `company_snapshot`) | Cần `$lookup` hoặc truy vấn thứ 2 khi xem chi tiết; ghi nhiều document → cần **ACID Transaction** |
| **Tần suất thay đổi** | Dữ liệu ít đổi (tên công ty, logo, thành phố) hoặc gắn chặt vòng đời cha | Dữ liệu tăng liên tục, có vòng đời độc lập (đơn, lịch phỏng vấn) |
| **Ví dụ quyết định** | `company_snapshot` nhúng vào `jobs` vì danh sách tin được đọc hàng nghìn lần/ngày, còn công ty hiếm khi đổi tên | `applications` không nhúng vào `jobs.applications[]` vì không giới hạn số lượng và cần Compound Unique `{candidate_id, job_id}` |
