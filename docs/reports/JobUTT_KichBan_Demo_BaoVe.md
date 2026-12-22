# KỊCH BẢN DEMO TRỰC TIẾP & 10 CÂU HỎI PHẢN BIỆN BẢO VỆ (TUẦN 10)

> **Dự án:** JobUTT — Hệ thống Tuyển dụng và Tìm việc làm trực tuyến (Đề tài 3 — Nhóm 1 — Lớp 75DCHT21 — UTT)
> **Giảng viên hướng dẫn:** **ThS. Trần Đức Thắng**
> **Thời lượng Demo trực tiếp:** `10 – 12 phút` *(không tính phần hỏi đáp Q&A)*
> **Tập dữ liệu nền:** **191,001 bản ghi** trên 7 Collection (`jobutt_db` · MongoDB 7.0 Replica Set `rs0`)
> **Kho mã nguồn:** https://github.com/thanhpham2k6/JobUTT

---

## 1. Chuẩn bị trước giờ bảo vệ (Checklist 5 phút trước khi lên bảng)

1. Mở **Docker Desktop** và kiểm tra `jobutt-mongo-rs0` ở trạng thái `healthy`:
   ```powershell
   docker compose -f docker/docker-compose.yml up -d
   docker ps
   ```
2. Xác nhận 3 migration (`v1`, `v2`, `v3`) & toàn vẹn **191,001 bản ghi**:
   ```powershell
   npm --prefix backend run migrate:status
   npm --prefix backend run db:verify
   ```
3. Mở sẵn **2 cửa sổ terminal** chạy Fullstack:
   - Terminal 1 (Backend `:5000`): `npm --prefix backend run dev`
   - Terminal 2 (Frontend `:5173`): `npm --prefix frontend run dev`
4. Mở sẵn **4 tab** (để chuyển mượt trong lúc thuyết trình):
   - Tab 1 (Trình duyệt): `http://localhost:5173/` (Web App JobUTT)
   - Tab 2 (Trình duyệt): `http://localhost:5000/api/docs` (Swagger UI — OpenAPI 3.0.3)
   - Tab 3 (MongoDB Compass): Kết nối sẵn `jobutt_db` (mở sẵn collection `jobs` để bấm `Explain Plan`)
   - Tab 4 (Terminal phụ): Để chạy nhanh lệnh `mongosh` kiểm chứng `jobutt_report_ro` (`code: 13`) và `npm --prefix backend test` / `db:verify` nếu giảng viên yêu cầu.
5. **Tài khoản demo có sẵn trong CSDL (nhập tại `/login`):**
   - `ADMIN`: `admin@jobutt.edu.vn` / `Admin@123456`
   - `HR` (`ACTIVE`, công ty `VERIFIED`, 48 tin / 76 đơn): `hr2@jobutt-seed.vn` / `SeedPass@123`
   - `CANDIDATE` (`ACTIVE`, 2 CV / 2 đơn): `candidate2@jobutt-seed.vn` / `SeedPass@123`
   - `HR` (`LOCKED` — test chặn đăng nhập HTTP `403`): `hr1@jobutt-seed.vn` / `SeedPass@123`

> [!TIP]
> **Mẹo phòng hờ khi bảo vệ:** Trong thư mục `backups/` luôn giữ sẵn file `jobutt_backup_20261215_182852.archive.gz` (`17.06 MB`). Sau khi demo tạo/sửa dữ liệu hoặc nếu muốn reset về đúng **191,001 bản ghi**, chỉ cần chạy 1 lệnh `scripts/restore-mongo.ps1` (khôi phục xong trong `~8 giây`).

---

## 2. Kịch bản Demo từng phút (Tổng: 11 phút)

### Cảnh 1 — Kiểm tra hạ tầng Replica Set `rs0` & sức khỏe hệ thống (`00:00 – 01:00`, ~1 phút)
- **Người trình bày:** Phạm Văn Thanh
- **Thao tác:**
  1. Mở `http://localhost:5000/api/health` trên trình duyệt → chỉ rõ JSON trả về:
     `{"status":"ok","database":"connected","reportDatabase":"connected","replicaSet":"rs0"}`.
  2. Nhấn mạnh: Backend **không dùng tài khoản `root`**, mà mở song song **2 kết nối** tách biệt: `jobutt_app_rw` (đọc/ghi nghiệp vụ) và `jobutt_report_ro` (chỉ đọc 2 Views).
  3. Chuyển sang terminal chạy nhanh `npm --prefix backend run migrate:status` (hoặc show tab MongoDB Compass thấy 7 Collection + 2 Views + 18 Custom Indexes).
- **Câu chốt:** *"Mọi ràng buộc `$jsonSchema strict`, Index và Views đều quản lý bằng `migrate-mongo` (v1–v3), tắt `autoCreate`/`autoIndex` trong Mongoose."*

### Cảnh 2 — Tìm kiếm tiếng Việt có/không dấu & Faceted Search `$facet` trên 40,000 tin (`01:00 – 02:30`, ~1.5 phút)
- **Người trình bày:** Vũ Quốc Doanh / Bùi Văn Thắng
- **Thao tác:**
  1. Trên `http://localhost:5173/`, gõ **`kỹ sư devops`** (có dấu), chọn **Đà Nẵng** + **HYBRID** trên sidebar → chỉ tổng số kết quả (`59` tin) và thời gian phản hồi (`~5–8 ms` ở DB).
  2. Xóa dấu, gõ **`ky su devops`** → kết quả khớp hệt nhau nhờ trường `search_normalized` và Text Index `idx_jobs_text_search` (`default_language: "none"`).
  3. Chỉ rõ **sidebar bên trái** hiển thị số đếm thật từ **4 nhánh thống kê `$facet`** (`by_city`, `by_work_mode`, `by_salary_bucket`, `by_skills`) trả về đồng thời trong **1 truy vấn Aggregation duy nhất** cùng nhánh phân trang `results`.

### Cảnh 3 — Kiểm chứng Mongoose Hook đồng bộ `company_snapshot` (`02:30 – 04:00`, ~1.5 phút)
- **Người trình bày:** Nguyễn Hữu Trọng
- **Thao tác:**
  1. Vào `/login`, đăng nhập tài khoản **`hr2@jobutt-seed.vn`** (`SeedPass@123`).
  2. Mở `/hr/jobs`, ghi nhớ tên công ty hiện tại trên một tin tuyển dụng bất kỳ của HR này (lấy từ `company_snapshot.name`).
  3. Sang `/hr/company`, đổi tên công ty (ví dụ thêm hậu tố `— Demo UTT`) và bấm **Lưu**.
  4. Quay lại `/hr/jobs` (F5) → chỉ cho giảng viên thấy **toàn bộ 48 tin tuyển dụng** của công ty đó đều đã tự động cập nhật `company_snapshot.name` nhờ `post('findOneAndUpdate')` hook gọi `JobModel.updateMany()`.
  5. *(Nhớ nhắc: sau buổi demo có thể đổi tên lại như cũ hoặc restore bản backup.)*

### Cảnh 4 — Ba luồng Multi-document ACID Transaction & Chặn lỗi `409 Conflict` (`04:00 – 07:00`, ~3 phút)
- **Người trình bày:** Nguyễn Hữu Trọng / Vũ Quốc Doanh
- **4a. Luồng 1 — Nộp CV ACID & Chống nộp trùng (`E11000`):**
  1. Đăng nhập tài khoản **`candidate2@jobutt-seed.vn`** (`SeedPass@123`).
  2. Mở `/hr/jobs` (hoặc tạo 1 tin mới `max_applications = 2, hiring_quota = 1` ở tài khoản HR trước đó, rồi mở chi tiết tin `/jobs/:id`).
  3. Bấm **Nộp hồ sơ ứng tuyển** lần 1 → thành công (`201 Created`), thanh tiến độ **Hồ sơ đã nhận** tăng từ `0/2` lên `1/2`.
  4. Bấm **Nộp hồ sơ ứng tuyển** lần 2 vào đúng tin đó → Toast đỏ báo lỗi nộp trùng hồ sơ (do Compound Unique Index `uq_applications_candidate_job` trả HTTP `409`), **và số hồ sơ đã nhận vẫn giữ nguyên `1/2`** (chứng minh Transaction rollback bước `$inc`).
- **4b. Luồng 2 — Đặt lịch phỏng vấn chống trùng ca & Giải phóng ca `CANCELLED`:**
  1. Đăng nhập lại **`hr2@jobutt-seed.vn`**, vào `/hr/applications`.
  2. Chọn đơn #1, đặt lịch phỏng vấn vào ngày `2029-10-20`, ca `09:00-10:00`, `Trực tuyến (Online)` → **`201 Created`**, đơn #1 chuyển `Mời phỏng vấn (INTERVIEW)`.
  3. Chọn đơn #2, cố tình đặt **cùng ngày `2029-10-20`, cùng ca `09:00-10:00`** → Toast đỏ báo trùng khung giờ phỏng vấn (Partial Unique Index `puq_interviews_interviewer_slot` trả HTTP `409`), và **đơn #2 vẫn nguyên trạng thái cũ** (rollback toàn bộ Transaction).
  4. Vào `/hr/interviews`, bấm **Hủy lịch (nhả ca)** trên đơn #1 (`CANCELLED`) → quay lại đặt đơn #2 đúng ca `09:00-10:00` → **`201 Created`** (chứng minh Partial Filter `{ status: "SCHEDULED" }` chỉ khóa ca đang hiệu lực).
- **4c. Luồng 3 — Chốt `HIRED` & Tự đóng tin `CLOSED`:**
  1. Trên đơn của tin có `hiring_quota = 1`, bấm **Xác nhận trúng tuyển** → **`200 OK`**, số lượng đã tuyển tăng lên `1/1`, trạng thái tin **tự động chuyển `Đã đóng (CLOSED)`**.
  2. Thử chốt tiếp 1 đơn khác (hoặc bấm lại) → bị chặn HTTP `409` do đã đủ chỉ tiêu tuyển dụng, đơn kia rollback nguyên vẹn.
- **Nhắc nhanh Stress Test:** Chiếu Slide 12 hoặc nhắc kết quả `npm --prefix backend run test:stress`: bắn `30` request nộp đơn song song vào `max_applications = 5` → đúng `5×201 / 25×409`; `20` đặt lịch cùng ca → `1×201 / 19×409`; `20` chốt `HIRED` vào `hiring_quota = 3` → `3×200 / 17×409`.

### Cảnh 5 — RBAC 2 lớp & 2 Read-only Views (`07:00 – 09:00`, ~2 phút)
- **Người trình bày:** Phạm Văn Thanh
- **5a. RBAC Lớp 1 (JWT + Tài khoản bị khóa):**
  1. Ở `/login`, nhập tài khoản bị khóa **`hr1@jobutt-seed.vn`** (`SeedPass@123`) → Toast đỏ báo *Tài khoản đã bị khóa bởi quản trị viên* (HTTP `403 ACCOUNT_LOCKED`).
  2. Đăng nhập **`ADMIN (admin@jobutt.edu.vn)`**, mở `/analytics` → chỉ rõ 2 biểu đồ **Phễu tuyển dụng (`v_recruitment_funnel`)** và **Top kỹ năng hot kèm lương TB (`v_hot_skills_stats`)** đọc qua kết nối `jobutt_report_ro`.
  3. Lướt nhanh `/admin` (duyệt doanh nghiệp `VERIFIED`/`REJECTED`, khóa/mở tài khoản `ACTIVE`/`LOCKED`).
- **5b. RBAC Lớp 2 (Chứng minh trực tiếp trên MongoDB Shell):**
  Chạy 2 lệnh trên Terminal phụ dùng đúng tài khoản `jobutt_report_ro`:
  ```powershell
  # 1. Đọc View v_hot_skills_stats -> THÀNH CÔNG
  docker exec jobutt-mongo-rs0 mongosh "mongodb://jobutt_report_ro:ReportPassword123@localhost:27017/jobutt_db?authSource=jobutt_db" --quiet --eval "printjson(db.v_hot_skills_stats.find().limit(2).toArray())"

  # 2. Cố đọc trực tiếp bảng gốc users (chứa password_hash) -> BỊ CHẶN code: 13 Unauthorized
  docker exec jobutt-mongo-rs0 mongosh "mongodb://jobutt_report_ro:ReportPassword123@localhost:27017/jobutt_db?authSource=jobutt_db" --quiet --eval "db.users.findOne()"
  ```
- **Câu chốt:** *"Ngay cả khi mã nguồn API gặp lỗ hổng ở nhánh thống kê, tài khoản `jobutt_report_ro` vẫn bị nhân MongoDB chặn cứng `code: 13 Unauthorized`, không thể lộ `password_hash` hay ghi sửa bảng gốc."*

### Cảnh 6 — Bấm `Explain Plan` trên MongoDB Compass & Chốt Backup/Restore (`09:00 – 11:00`, ~2 phút)
- **Người trình bày:** Nguyễn Quang Lương / Nguyễn Hữu Trọng
- **Thao tác:**
  1. Mở **MongoDB Compass** → `jobutt_db.jobs` (40,000 docs) → tab **Explain Plan**.
  2. Nhập Filter: `{ "status": "OPEN", "company_snapshot.city": "Đà Nẵng", "work_mode": "REMOTE" }`, Sort: `{ "created_at": -1 }`, Limit: `20` → bấm **Explain**.
  3. Chỉ rõ kết quả xanh mượt: **`IXSCAN`** (`idx_jobs_status_snapshot_city_mode_created`), **Documents Examined: `20`**, **Index Keys Examined: `20`**, **Documents Returned: `20`**, **Execution Time: `~0–1 ms`**, **không có `SORT` trên RAM** (tuân thủ ESR).
  4. *(Nếu giảng viên hỏi về Backup/Restore):* Chỉ file `backups/jobutt_backup_20261215_182852.archive.gz` (`17.06 MB`) và chạy nhanh `npm --prefix backend run db:verify` (hoặc trình bày bảng diễn tập: drop 100,000 docs → khôi phục `RTO = 8.05s`, `RPO = 0`).

---

## 3. Bộ 10 câu hỏi phản biện trọng tâm giảng viên CSDL hay hỏi & Gợi ý trả lời

| # | Câu hỏi phản biện của Giảng viên | Gợi ý trả lời ngắn gọn, trúng trọng tâm kỹ thuật |
| :-: | --- | --- |
| **1** | **Tại sao lại chọn MongoDB cho bài toán tuyển dụng thay vì SQL Server / PostgreSQL?** | Dữ liệu tuyển dụng (CV đa phiên bản với mảng `skills[]`, `experiences[]`, `educations[]`, tin tuyển dụng, mảng lịch sử `status_history[]`) có tính bán cấu trúc, đọc theo từng khối (aggregate). MongoDB giúp đọc trọn vẹn 1 CV hoặc 1 tin tuyển dụng chỉ trong 1 truy vấn không cần `JOIN` 4–5 bảng, đồng thời vẫn đảm bảo ràng buộc chặt nhờ `$jsonSchema strict` và tính nguyên tử nhờ Multi-document ACID Transaction trên Replica Set `rs0`. |
| **2** | **Tại sao `company_snapshot` lại nhúng (Embed) vào `jobs`, trong khi `applications` lại tham chiếu (Reference) sang `jobs`?** | Áp dụng nguyên tắc tỷ lệ đọc/ghi và giới hạn 16MB/document: tên/logo/thành phố công ty **đọc rất nhiều** (mỗi trang danh sách 40K tin đều hiện) nhưng **rất ít thay đổi**, nên nhúng `company_snapshot` để tránh `$lookup`, rồi đồng bộ khi sửa bằng Mongoose Hook `post('findOneAndUpdate')`. Ngược lại, 1 tin hot có thể nhận hàng nghìn đơn ứng tuyển (`unbounded array`), nên `applications` phải tách riêng và tham chiếu `job_id`, `candidate_id`, `resume_id`, `company_id`. |
| **3** | **Nếu đã validate bằng Zod ở Backend và Mongoose Schema ở ODM, tại sao vẫn phải viết `$jsonSchema strict` ở MongoDB?** | Đây là mô hình **phòng thủ theo chiều sâu (Defense-in-Depth)**. Zod chỉ bảo vệ request đi qua HTTP API. Nếu có người chèn trực tiếp bằng `mongosh`, MongoDB Compass, hoặc script seeding/migration lỗi bỏ qua ODM, nhân MongoDB sẽ chặn ngay ở tầng lưu trữ với mã lỗi **`121` (`Document failed validation`)** — nhóm đã chứng minh trực tiếp trong `schema-validation.test.ts`. |
| **4** | **Phân biệt Compound Unique Index và Partial Unique Index trong JobUTT? Tại sao `interviews` phải dùng Partial Unique Index?** | `applications` dùng **Compound Unique Index** `{candidate_id: 1, job_id: 1}` để cấm tuyệt đối 1 ứng viên nộp 2 đơn vào cùng 1 tin. Riêng `interviews`, nếu dùng Unique thường cho `{interviewer_id, interview_date, time_slot}` thì khi 1 lịch bị **`CANCELLED`** (hủy), HR sẽ **không bao giờ đặt lại được ca đó nữa**! Vì vậy nhóm gắn `partialFilterExpression: { status: "SCHEDULED" }` để chỉ chặn trùng đối với các lịch **đang hiệu lực**. |
| **5** | **Quy tắc ESR (Equality – Sort – Range) được áp dụng thế nào trong Compound Index của `jobs`?** | Trong `Q1`, truy vấn lọc bằng (`Equality`) theo `status`, `company_snapshot.city`, `work_mode` và sắp xếp (`Sort`) theo `created_at: -1`. Nhóm đặt thứ tự khóa Index là `{ status: 1, "company_snapshot.city": 1, work_mode: 1, created_at: -1 }`. Nhờ đúng thứ tự **E → S**, MongoDB đi thẳng tới đúng nhánh B-Tree đã sắp xếp sẵn, đọc đúng `20` key và `20` document (giảm `99.95%` so với `40,000`), và **triệt tiêu hoàn toàn bước `SORT` trên RAM** (tránh lỗi vượt giới hạn `32MB` / `100MB` in-memory sort). |
| **6** | **Tại sao tìm kiếm tiếng Việt bằng Text Index `Q4`/`Q5` lại phải thêm trường `search_normalized` và lọc stopword?** | Thứ nhất, MongoDB Text Index bản Community **không hỗ trợ stemming tiếng Việt** và phân biệt dấu/chữ `Đ`, nên nhóm đặt `default_language: "none"` và chuẩn hóa `Đ → d` + bỏ dấu bằng Unicode NFD vào `search_normalized`. Thứ hai, khi query nhiều từ như `"kỹ sư devops"`, nếu đưa từ phổ biến `"kỹ"`, `"sư"` vào `$text`, MongoDB sinh `TEXT_OR` quét tới `40,000` tin. Nhóm tách từ chức danh phổ biến (`VN_COMMON_TITLE_STOPWORDS`) ra khỏi `$text` probe để Index chỉ quét `~3,200` tin đặc trưng (`-92%`), rồi kiểm tra đủ token trên tập nhỏ đó. |
| **7** | **Tại sao Multi-document ACID Transaction trong MongoDB bắt buộc phải chạy Replica Set `rs0` (kể cả khi chỉ có 1 node)?** | Multi-document Transaction cần **Oplog (`local.oplog.rs`)** để ghi nhật ký giao dịch, quản lý timestamp phân tán (MVCC snapshot isolation) và hỗ trợ `rollback` / `recovery` khi gặp sự cố giữa chừng. MongoDB standalone không tạo Oplog, nên trong `docker-compose.yml` nhóm khởi tạo single-node Replica Set `rs0` kèm `--keyFile` (bắt buộc khi bật đồng thời auth và replSet). |
| **8** | **Khi 30 ứng viên nộp đơn cùng 1 mili-giây vào tin có `max_applications = 5`, điều gì xảy ra bên trong MongoDB?** | Các Transaction cùng cố cập nhật `applied_count` của cùng 1 document `jobs`, nên WiredTiger phát sinh **`WriteConflict` (code `112` / `TransientTransactionError`)** thay vì ghi đè sai số (lost update). Hàm `runInTransaction()` tự động `retry` (tối đa `25` lần với backoff + jitter) ở mức `readConcern: "snapshot"` và `writeConcern: "majority"`. 5 giao dịch đầu thỏa điều kiện `$expr: { $lt: ["$applied_count", "$max_applications"] }` trả `201`; 25 giao dịch còn lại nhận `409 MAX_APPLICATIONS_REACHED` và rollback sạch. |
| **9** | **Tại sao `mongodump --oplog` không được truyền `--db jobutt_db`, và `mongorestore --oplogReplay` không đi chung với `--nsInclude`?** | Cả hai đều là ràng buộc nhất quán thời điểm (point-in-time) của MongoDB Database Tools: `local.oplog.rs` ghi tuần tự mọi thay đổi ở cấp toàn instance, nên `mongodump --oplog` phải dump toàn cụm để khớp với oplog. Tương tự, `mongorestore` từ chối gộp `--oplogReplay` với `--nsInclude` (`cannot use --oplogReplay with includes specified`). Khi chạy `--oplogReplay --drop --gzip` mà **không** bật `--restoreDbUsersAndRoles`, MongoDB tự động bỏ qua `local.*`, `config.*` và giữ nguyên `admin.system.users/roles`, đồng thời khôi phục đủ `191,004` docs trong `8.05s`. |
| **10** | **Trong đồ án có 2 lớp RBAC — khác biệt giữa `403` ở API và `code: 13` ở MongoDB là gì?** | **`HTTP 403`** là RBAC **Lớp 1 (tầng ứng dụng)**: middleware Express kiểm tra vai trò JWT (`ADMIN`/`HR`/`CANDIDATE`), trạng thái `ACTIVE`, và so khớp `company_id` để cô lập dữ liệu giữa HR công ty A và công ty B. **`code: 13 (Unauthorized)`** là RBAC **Lớp 2 (tầng nhân CSDL)**: tài khoản `jobutt_report_ro` chỉ được gán custom role `readJobuttViewsOnly` (`find` trên 2 Views `v_recruitment_funnel`, `v_hot_skills_stats`), nên chính MongoDB từ chối mọi thao tác đọc `users` hay ghi `jobs`. |
