# Sơ đồ Document Schema — 7 Collection JobUTT

> Thiết kế từ Tuần 2, cập nhật sau migration thứ năm · Nhóm 1 (Lớp 75DCHT21 — GVHD: ThS. Trần Đức Thắng) · Người phụ trách: Bùi Văn Thắng
> Dùng tên trường `snake_case`, thời gian lưu kiểu `Date` (UTC), tiền tệ mặc định `VND`.
> **PK** khóa chính · **FK** tham chiếu (Referencing) · **UK** Unique · chú thích `EMBEDDED` = trường nhúng · `PARTIAL UNIQUE` = Unique có điều kiện.
> [Dữ liệu minh họa](../schemas-sample.json) dùng MongoDB Extended JSON v2. Đọc bằng `EJSON.parse`. Ngày trong ví dụ là mốc cố định và các tài khoản dùng để minh họa lược đồ.

---

Trường `email_verification_token` lưu giá trị băm của mã xác nhận, hết hạn sau 24 giờ. Xác nhận thành công đặt `email_verified` thành `true`, đồng thời xóa giá trị mã băm và ngày hết hạn.

## 1. Sơ đồ quan hệ (Mermaid `erDiagram`)

```mermaid
erDiagram
    companies |o--o{ users : "company_id (HR thuộc công ty)"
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
        bool email_verified
        string email_verification_token "ma bam, co the null"
        date email_verification_expires "co the null"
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
        array skills "EMBEDDED string array, toi da 15 phan tu"
        object salary_range "EMBEDDED min, max, currency"
        object location "EMBEDDED city, address"
        string work_mode "ONSITE | HYBRID | REMOTE"
        int hiring_quota "lon hon hoac bang 1"
        int max_applications "lon hon hoac bang 1"
        int applied_count "lon hon hoac bang 0"
        int hired_count "lon hon hoac bang 0"
        date deadline
        date archived_at "tuy chon, tin da go"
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
        bool is_default "PARTIAL UNIQUE theo candidate_id"
        date archived_at "tuy chon, CV da an"
        date created_at
        date updated_at
    }

    applications {
        ObjectId _id PK
        ObjectId candidate_id FK "COMPOUND UNIQUE voi job_id"
        ObjectId job_id FK "COMPOUND UNIQUE voi candidate_id"
        ObjectId resume_id FK "ref resumes"
        ObjectId company_id FK "ref companies"
        object resume_snapshot "EMBEDDED ban CV khi nop"
        string resume_snapshot_source "BEFORE_EDIT neu bo sung tu CV cu"
        object job_snapshot "EMBEDDED noi dung tin khi nop"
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
        ObjectId interviewer_id FK "ref users HR"
        ObjectId candidate_id FK "ref users CANDIDATE"
        date interview_date "ngay lich luu tai UTC 00:00"
        string time_slot "gio Viet Nam, VD 09:00-10:00"
        array slot_minutes "phut trong ca, dung cho PARTIAL UNIQUE"
        object legacy_slot "ngay va ca goc neu migration chuan hoa"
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

## 2. Chỉ mục và ràng buộc

Sau sáu [migration](../../backend/migrations/) (`v1–v6`), bảy collection có **24 chỉ mục do dự án tạo**. Con số này gồm 9 chỉ mục duy nhất/PUQ và 15 chỉ mục phục vụ truy vấn (bao gồm `idx_jobs_skills_norm_status_created` ở v6), ngoài các chỉ mục `_id` tự động. Ký hiệu `FK` trong sơ đồ diễn tả tham chiếu bằng `ObjectId`. Backend kiểm tra liên kết khi ghi và `db:verify` đối chiếu lại chúng cùng validator `$expr` liên trường.

### 2.1. Chín chỉ mục duy nhất

| Collection | Tên chỉ mục | Khóa theo thứ tự | Điều kiện áp dụng |
| --- | --- | --- | --- |
| `users` | `uq_users_email` | `email` | Mọi tài khoản |
| `companies` | `uq_companies_tax_code` | `tax_code` | Mọi công ty |
| `applications` | `uq_applications_candidate_job` | `candidate_id, job_id` | Kể cả đơn đã rút hoặc bị từ chối |
| `saved_jobs` | `uq_saved_jobs_candidate_job` | `candidate_id, job_id` | Mọi tin lưu |
| `resumes` | `puq_resumes_candidate_default` | `candidate_id` | `is_default: true` |
| `interviews` | `puq_interviews_interviewer_slot` | `interviewer_id, interview_date, time_slot` | `status: "SCHEDULED"` |
| `interviews` | `puq_interviews_candidate_slot` | `candidate_id, interview_date, time_slot` | `status: "SCHEDULED"` |
| `interviews` | `puq_interviews_interviewer_minutes` | `interviewer_id, interview_date, slot_minutes` | `status: "SCHEDULED"` |
| `interviews` | `puq_interviews_candidate_minutes` | `candidate_id, interview_date, slot_minutes` | `status: "SCHEDULED"` |

Mọi khóa trong bảng trên đều tăng dần. Hai chỉ mục theo `time_slot` chặn trùng ca chính xác. Hai chỉ mục đa khóa theo `slot_minutes` chặn cả trường hợp giao nhau một phần. Ngày lịch theo giờ Việt Nam được lưu dưới dạng ngày UTC lúc 00:00. Trường `time_slot` chứa khung giờ địa phương, còn `slot_minutes` chứa từng phút từ lúc bắt đầu đến ngay trước lúc kết thúc.

Ví dụ, `09:00-10:00` chiếm các phút 540–599. Ca `09:30-10:30` trùng 30 phút nên cùng người phỏng vấn hoặc ứng viên không thể nhận cả hai ca trong một ngày. Ca `10:00-11:00` bắt đầu ở phút 600 và không trùng. Lịch `CANCELLED` hoặc `COMPLETED` giải phóng các khóa này. Migration giữ giá trị gốc trong `legacy_slot` khi phải chuẩn hóa ngày hoặc chuỗi giờ cũ.

### 2.2. Mười bốn chỉ mục truy vấn

Các trường dưới đây được liệt kê đúng thứ tự khóa. Dấu `−` cho biết trường được sắp giảm dần. Các khóa còn lại tăng dần, trừ chỉ mục văn bản.

| Collection | Tên chỉ mục | Trường |
| --- | --- | --- |
| `jobs` | `idx_jobs_status_snapshot_city_mode_created` | `status, company_snapshot.city, work_mode, −created_at` |
| `jobs` | `idx_jobs_status_location_city_mode_created` | `status, location.city, work_mode, −created_at` |
| `jobs` | `idx_jobs_company_status_created` | `company_snapshot.company_id, status, −created_at` |
| `jobs` | `idx_jobs_skills_status_created` | `skills, status, −created_at` |
| `jobs` | `idx_jobs_text_search` | `search_normalized` và `title` dạng text, trọng số lần lượt 5 và 10, `default_language: "none"` |
| `applications` | `idx_applications_company_status_created` | `company_id, status, −created_at` |
| `applications` | `idx_applications_candidate_created` | `candidate_id, −created_at` |
| `applications` | `idx_applications_job_status` | `job_id, status` |
| `resumes` | `idx_resumes_candidate_default` | `candidate_id, −is_default, −created_at` |
| `resumes` | `idx_resumes_skills_created` | `skills, −created_at` |
| `interviews` | `idx_interviews_company_status_date` | `company_id, status, interview_date, time_slot` |
| `interviews` | `idx_interviews_candidate_date` | `candidate_id, interview_date, time_slot` |
| `interviews` | `idx_interviews_application_status` | `application_id, status` |
| `interviews` | `idx_interviews_job_company_status` | `job_id, company_id, status` |

## 3. Dữ liệu nhúng và dữ liệu tham chiếu

| Trường | Nội dung và vòng đời |
| --- | --- |
| `jobs.company_snapshot` | Gồm `company_id`, `name`, `logo_url`, `city`. Khi công ty sửa tên, logo hoặc thành phố, hook cập nhật theo lô cả bản sao công ty và `search_normalized` trong giao dịch. `location.city` vẫn là nơi làm việc của tin. |
| `jobs.skills`, `jobs.location`, `jobs.salary_range` | API nhận tối đa 15 kỹ năng cho một tin. Thành phố, địa chỉ và dải lương đi cùng tin. Bộ lọc lương dùng điều kiện giao khoảng, nên tin có mức 20–35 triệu xuất hiện trong cả nhóm 15–30 và 30–50 triệu. |
| `resumes.skills`, `experiences`, `educations` | CV chứa thông tin kỹ năng, kinh nghiệm và học vấn. Ngày kết thúc có thể trống hoặc từ ngày bắt đầu trở đi. GPA nếu có nằm trong khoảng 0–4. |
| `applications.resume_snapshot` | Đơn mới giữ `title`, `summary`, `skills`, `experiences`, `educations` và `is_default` khi nộp. Với đơn cũ thiếu bản chụp, lần sửa hoặc ẩn CV đầu tiên lưu bản còn biết trước thay đổi và đánh dấu `resume_snapshot_source: "BEFORE_EDIT"`. Bản này có thể khác CV ở thời điểm nộp. |
| `applications.job_snapshot` | Đơn mới giữ `title`, `description`, `skills`, `location`, `work_mode`, `salary_range`, `company_snapshot` và `deadline` của tin tại thời điểm ứng tuyển. Trường này có thể thiếu ở đơn cũ. |
| `applications.status_history` | Mỗi mốc gồm `status`, `changed_by`, `note` và `changed_at`. Đặt lại lịch khi đơn vẫn ở `INTERVIEW` cập nhật mốc cuối. Từng lịch cũ vẫn được lưu riêng trong `interviews`. |

Mỗi đơn vẫn tham chiếu `job_id` và `resume_id` để truy ngược bản gốc. Việc gỡ tin hoặc ẩn CV ghi `archived_at` thay vì xóa bản ghi. Gỡ tin đồng thời chuyển tin sang `CLOSED`. Ẩn CV mặc định sẽ bỏ cờ mặc định và chọn CV còn lại được cập nhật gần nhất nếu có. Chỉ mục duy nhất cho phép mỗi ứng viên có tối đa một CV mặc định.

`jobs.applied_count` đếm toàn bộ đơn của tin, kể cả đơn đã rút. `jobs.hired_count` chỉ đếm đơn `HIRED`. Giao dịch nộp đơn và chốt tuyển cập nhật bộ đếm cùng bản ghi ứng tuyển. [Quy trình nghiệp vụ](use-case.md) mô tả các điều kiện và chuyển trạng thái.

## 4. Bốn view báo cáo

| View | Nguồn | Chức năng |
| --- | --- | --- |
| `v_recruitment_funnel` | `applications` | Nhóm đơn theo công ty và tin, đếm trạng thái và tính tỷ lệ trúng tuyển. |
| `v_hot_skills_stats` | `jobs` | Tổng hợp kỹ năng và lương của các tin mở chưa gỡ, chưa hết hạn, còn chỗ nhận đơn và còn chỉ tiêu. |
| `v_report_jobs` | `jobs` | Cung cấp mã tin, tiêu đề, trạng thái, chỉ tiêu, mã và tên công ty để ghép thông tin sau phân trang. |
| `v_report_interviews` | `interviews` | Chỉ cung cấp mã đơn, tin, công ty và trạng thái để đếm lịch đang chờ và số đơn đã phỏng vấn. |

Tài khoản báo cáo đọc bốn view qua quyền `find`. API lọc theo công ty của HR trước khi trả dữ liệu phễu. Hai view phụ không chứa tên ứng viên, liên kết họp, ghi chú hay nội dung CV.
