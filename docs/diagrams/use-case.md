# JobUTT — Quy trình tuyển dụng và quyền truy cập

Nhóm 1 · 75DCHT21 · GVHD ThS. Trần Đức Thắng · Phụ trách Bùi Văn Thắng và Phạm Văn Thanh

Tài liệu mô tả phiên bản sau [năm migration](../../backend/migrations/). Xem [lược đồ bảy collection](schema-7-collections.md) để đối chiếu từng trường, khóa và view.

## 1. Tác nhân và xác thực

- Khách có thể tìm việc, xem tin công khai, thông tin công ty và thống kê kỹ năng.
- Ứng viên (`CANDIDATE`) lưu tin, quản lý CV, nộp hoặc rút đơn, theo dõi lịch phỏng vấn.
- Nhân sự (`HR`) quản lý tin, đơn, lịch và báo cáo của doanh nghiệp mình.
- Quản trị viên (`ADMIN`) duyệt doanh nghiệp, quản lý tài khoản, gỡ tin và theo dõi báo cáo toàn hệ thống.

Người dùng chỉ tự đăng ký vai trò `CANDIDATE` hoặc `HR`. Khi `REQUIRE_EMAIL_VERIFICATION=true`, API đăng ký trả `access_token: null`. Tài khoản mới phải xác nhận email để đăng nhập và dùng API cần xác thực. Mỗi liên kết có hiệu lực 24 giờ. Gửi lại sẽ thay thế mã cũ. Middleware kiểm tra tài khoản hiện tại trên mỗi yêu cầu có xác thực, kể cả khi JWT chưa hết hạn.

## 2. Chức năng theo tác nhân

```mermaid
flowchart LR
    G["Khách"] --- Search["Tìm việc và xem kỹ năng phổ biến"]
    C["Ứng viên"] --- Search
    C --- CV["Quản lý CV và lưu tin"]
    C --- Apply["Nộp, theo dõi và rút đơn"]
    C --- Calendar["Xem lịch phỏng vấn"]
    H["Nhân sự"] --- Company["Đăng ký và sửa hồ sơ doanh nghiệp"]
    H --- Post["Đăng, sửa, đóng hoặc gỡ tin"]
    H --- Review["Xem CV đã nộp, sàng lọc và gửi đề nghị"]
    H --- Interview["Đặt, đổi, hủy và đánh giá lịch"]
    H --- Hire["Chốt trúng tuyển"]
    H --- Funnel["Xem phễu tuyển dụng"]
    A["Quản trị viên"] --- Moderate["Duyệt công ty, khóa tài khoản và gỡ tin"]
    A --- Funnel
    A --- Manage["Xem đơn, hủy và đánh giá lịch"]
```

## 3. Quy trình sáu bước

```mermaid
flowchart TD
    Company["1. HR đăng ký doanh nghiệp"] --> Verify{"ADMIN phê duyệt?"}
    Verify -->|Từ chối| Stop["Đóng tin đang mở"]
    Verify -->|Duyệt| Job["2. HR đăng tin đã có hạn nộp và chỉ tiêu"]
    Job --> Search["3. Ứng viên tìm việc và có thể lưu tin"]
    Search --> Apply["4. Nộp CV và tạo đơn APPLIED"]
    Apply --> Review{"HR xử lý đơn"}
    Review -->|Sàng lọc| Screen["SCREENING"]
    Screen --> Review
    Review -->|Mời phỏng vấn| Interview["5. Đặt lịch và chuyển đơn sang INTERVIEW"]
    Interview -->|FAIL| Rejected["REJECTED"]
    Interview -->|PASS| Decision{"HR quyết định"}
    Decision -->|Vòng tiếp theo| Interview
    Decision -->|Đề nghị| Offer["OFFER"]
    Decision -->|Tuyển| Hired["6. HIRED và tăng số đã tuyển"]
    Review -->|Đề nghị trực tiếp| Offer
    Review -->|Tuyển thẳng| Hired
    Review -->|Từ chối| Rejected
    Offer -->|Chốt tuyển| Hired
    Hired -->|Đủ chỉ tiêu| Closed["CLOSED"]
```

| Bước | Kiểm tra và thay đổi dữ liệu |
| --- | --- |
| 1. Duyệt doanh nghiệp | HR chưa thuộc công ty nào mới được tạo hồ sơ `PENDING`. Giao dịch gắn `users.company_id` và tạo công ty có `tax_code` duy nhất. Khi từ chối công ty, hệ thống đóng các tin `OPEN` trong cùng giao dịch. Nếu được duyệt lại, HR tự mở lại từng tin còn phù hợp. |
| 2. Đăng tin | Chỉ HR của công ty `VERIFIED` được tạo tin. Tin mở phải còn hạn và còn chỉ tiêu. HR không thể hạ chỉ tiêu dưới số đã tuyển hoặc giảm giới hạn hồ sơ dưới số đã nộp. Tin nháp chỉ dành cho HR cùng công ty và ADMIN. Gỡ tin sẽ đóng và đánh dấu `archived_at`, giữ các liên kết đã phát sinh. |
| 3. Tìm việc | `GET /api/jobs/search` mặc định lọc tin `OPEN` chưa gỡ, còn hạn, còn chỗ nhận đơn và chưa đủ người. `$facet` trả trang kết quả, tổng số và bốn nhóm thống kê. Với `disjunctive=true`, mỗi nhóm thành phố, hình thức làm việc và lương bỏ qua bộ lọc của chính nhóm đó khi đếm. Một dải lương có thể giao với nhiều nhóm. |
| 4. Nộp đơn | CV phải thuộc ứng viên và chưa bị ẩn. Doanh nghiệp vẫn phải được duyệt. Giao dịch kiểm tra lại hạn và giới hạn, tăng `applied_count`, lưu `resume_snapshot`, `job_snapshot` và tạo đơn có lịch sử ban đầu. Cặp ứng viên và tin chỉ được nộp một lần. Nếu trùng, giao dịch hoàn tác cả lần tăng bộ đếm. |
| 5. Phỏng vấn | Người phỏng vấn phải là HR đang hoạt động cùng doanh nghiệp. Ca bắt đầu trong tương lai theo giờ Việt Nam. Giao dịch chuyển đơn sang `INTERVIEW` và tạo lịch `SCHEDULED`. Khi đổi lịch, ca cũ được hủy cùng giao dịch. Nếu ca mới bị trùng, trả HTTP 409 và giữ ca cũ. |
| 6. Chốt tuyển | `PATCH /api/applications/:id/hire` cập nhật đơn, lịch sử và `hired_count` trong một giao dịch. Đạt `hiring_quota` thì tin tự đóng. Khi nhiều yêu cầu tranh suất cuối, chỉ yêu cầu còn chỉ tiêu được ghi nhận. |

### Vòng đời đơn

Bảng dưới đây mô tả [các chuyển trạng thái hợp lệ](../../backend/src/modules/applications/workflow.ts). Đổi trạng thái qua `PATCH /api/applications/:id/status`, trừ đặt lịch và chốt tuyển có API riêng.

| Trạng thái hiện tại | Trạng thái tiếp theo |
| --- | --- |
| `APPLIED` | `SCREENING`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`, `WITHDRAWN` |
| `SCREENING` | `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`, `WITHDRAWN` |
| `INTERVIEW` | `INTERVIEW` (đổi ca hoặc vòng mới), `OFFER`, `HIRED`, `REJECTED`, `WITHDRAWN` |
| `OFFER` | `HIRED`, `REJECTED`, `WITHDRAWN` |
| `HIRED`, `REJECTED`, `WITHDRAWN` | Đã kết thúc |

- Chỉ ứng viên sở hữu đơn được rút. Rút đơn giữ nguyên tổng số hồ sơ từng nộp và khóa duy nhất của lần nộp đó.
- Hủy lịch để giải phóng ca giữ nguyên trạng thái đơn. Hoàn thành lịch phải ghi `PASS` hoặc `FAIL`. Đạt phỏng vấn cho phép HR quyết định bước tiếp theo. Không đạt chuyển đơn sang `REJECTED` cùng giao dịch. Lịch đã kết thúc hoặc hủy không được đánh giá lại.
- Khi gửi đề nghị hoặc kết thúc đơn, hệ thống hủy các lịch đang chờ của đơn. Nếu dữ liệu cũ có lịch đã hoàn thành với kết quả `FAIL`, hệ thống chặn đặt thêm lịch, gửi đề nghị và chốt tuyển.

## 4. Phạm vi quyền tại API

| Chức năng | Ứng viên | HR | ADMIN |
| --- | --- | --- | --- |
| Đăng ký công ty | — | Khi chưa có công ty | — |
| Sửa hồ sơ công ty | — | Công ty mình | Mọi công ty |
| Duyệt công ty, khóa hoặc mở tài khoản | — | — | Có, trừ tự khóa mình |
| Tạo, sửa và đóng tin | — | Công ty mình | — |
| Gỡ tin | — | Công ty mình | Mọi tin |
| Lưu và bỏ lưu tin | Của mình | — | — |
| CV | Quản lý CV của mình | Xem bản đã nộp qua đơn thuộc công ty | Đọc CV theo ID hoặc qua đơn |
| Xem đơn và lịch | Của mình | Công ty mình | Toàn hệ thống |
| Nộp, rút đơn | Của mình | — | — |
| Sàng lọc, gửi đề nghị, từ chối, chốt tuyển | — | Công ty mình | — |
| Đặt hoặc đổi lịch | — | Công ty mình | — |
| Hủy hoặc đánh giá lịch | — | Công ty mình | Toàn hệ thống |
| Phễu tuyển dụng | — | Công ty mình | Toàn hệ thống |

## 5. Tài khoản MongoDB và báo cáo

| Tài khoản kỹ thuật | Phạm vi |
| --- | --- |
| `admin` | Quản trị hạ tầng, migration và kiểm định. Backend phục vụ yêu cầu thông thường bằng hai kết nối bên dưới. |
| `jobutt_app_rw` | `readWrite` trên database ứng dụng. Backend kiểm tra chủ sở hữu theo tài khoản và công ty. |
| `jobutt_report_ro` | Role `readJobuttViewsOnly` chỉ cấp `find` trên `v_recruitment_funnel`, `v_hot_skills_stats`, `v_report_jobs`, `v_report_interviews`. Không có quyền đọc trực tiếp bảy collection gốc. |

API phễu phân trang trước khi ghép hai view phụ. `scheduled_interviews` đếm lịch đang chờ. Tỷ lệ phỏng vấn dùng số đơn khác nhau có ít nhất một lịch `COMPLETED` chia cho tổng đơn, nên phỏng vấn nhiều vòng chỉ tính một lần. Tỷ lệ trúng tuyển dùng số đơn `HIRED` chia cho tổng đơn.
