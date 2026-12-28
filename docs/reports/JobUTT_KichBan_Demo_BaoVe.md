# KỊCH BẢN DEMO TRỰC TIẾP & 10 CÂU HỎI PHẢN BIỆN BẢO VỆ (TUẦN 10)

> **Dự án:** JobUTT — Hệ thống Tuyển dụng và Tìm việc làm trực tuyến (Đề tài 3 — Nhóm 1 — Lớp 75DCHT21 — UTT)
> **Giảng viên hướng dẫn:** **ThS. Trần Đức Thắng**
> **Thời lượng Demo trực tiếp:** `10 – 12 phút` *(không tính phần hỏi đáp Q&A)*
> **Tập dữ liệu nền:** **191,001 bản ghi** trên 7 Collection (`jobutt_db` · MongoDB 7.0 Replica Set `rs0`)
> **Kho mã nguồn:** https://github.com/thanhpham2k6/JobUTT

---

## 1. Chuẩn bị trước giờ bảo vệ

Dùng một **bản demo riêng** theo [hướng dẫn triển khai](../DEPLOY_GUIDE.md). Chạy trước `npm --prefix backend run test:fullstack` và mở [biên bản kiểm thử](JobUTT_KiemThu_Va_NangCap.md). Giữ sẵn [Swagger](http://localhost:5000/api/docs) và hai phiên trình duyệt độc lập. Không nạp lại dữ liệu trên hệ thống đang dùng.

| Vai trò | Tài khoản khi tạo bộ dữ liệu mới | Nhiệm vụ |
|---|---|---|
| HR | `hr2@jobutt-seed.vn` | Mở `/hr/jobs` và `/hr/applications` |
| Ứng viên | `candidate2@jobutt-seed.vn` | Mở tin công khai `/jobs/:id` và quản lý CV |
| ADMIN | Giá trị `SEED_ADMIN_EMAIL` | Xem thống kê liên công ty |

HR và ứng viên dùng `SEED_DEMO_PASSWORD` đã cấu hình lúc tạo bộ dữ liệu. Dùng mật khẩu quản trị đã đặt riêng. Không chiếu biến môi trường hoặc JWT. Đánh dấu sẵn hai tin mới nhất của HR demo, mỗi tin tuyển một người và nhận tối đa hai đơn. Một tin chưa có đơn, tin còn lại có hai đơn APPLIED. Nếu bộ cũ thiếu hai tin, HR tạo hai tin thử còn hạn và chuẩn bị hai đơn của hai ứng viên khác nhau.

## 2. Kịch bản 11 phút

| Thời gian | Thao tác | Điều cần chứng minh |
|---|---|---|
| 0–1 phút | Xem Docker healthy, `GET /api/health` và kết quả `db:verify` đã chạy trước. | Replica set hoạt động, 7 collection strict (`$jsonSchema` + `$expr` v6), 24 chỉ mục tự tạo và 4 view. |
| 1–2,5 phút | Tìm “kỹ sư devops” và “ky su devops” tại Đà Nẵng, HYBRID. Đổi khoảng lương. | Hai cách gõ trả cùng tổng tại cùng thời điểm. Một tin 12–20 triệu có thể thuộc hai nhóm lương. |
| 2,5–4 phút | HR đổi tên doanh nghiệp thử thành tên duy nhất. Tìm tên mới rồi khôi phục tên ban đầu. | Cả `company_snapshot` và văn bản tìm kiếm thay đổi. Tên cũ có thể vẫn có trong mô tả tin. |
| 4–6 phút | Ứng viên tạo CV có kinh nghiệm, học vấn, nộp cùng thư vào tin trống, sau đó sửa CV. HR mở “Xem CV và thư giới thiệu”. | HR thấy CV, thư và tin lúc nộp. Gửi lại cùng cặp ứng viên và tin qua API trả 409. |
| 6–7,5 phút | HR đặt lịch tương lai. Với đơn khác, thử đặt ca giao nhau rồi đặt ca sát giờ. Hoàn tất một lịch với FAIL. | Ca giao nhau trả 409 và đơn không đổi. FAIL từ chối đơn, chặn chốt tuyển. |
| 7,5–9 phút | Với tin còn đủ hai đơn, HR chốt một đơn. Thử chốt đơn thứ hai qua API. So sánh báo cáo HR và ADMIN. | Tin tự đóng ở 1/1. Chốt thêm trả 409. Tỷ lệ phỏng vấn chỉ tính đơn đã có lịch COMPLETED. |
| 9–11 phút | Mở [số đo explain 191K v6](../benchmarks/v6-explain-191k-20261228.json) (mục `medianSummary`) và biên bản phục hồi. | Q1 đọc 20 tài liệu thay cho 40.000 (`-99.95%` docs, `-91.64%` thời gian). Trình bày đối chiếu dữ liệu sau phục hồi. Không thao tác xóa khi trình diễn. |

Khi thử phỏng vấn, dùng đơn ở tin trống để minh họa FAIL và hủy lịch thử ở tin hai đơn trước bước chốt. Nếu hết thời gian, dùng bằng chứng kiểm thử tải để minh họa xung đột. Các yêu cầu chuyển trạng thái trong [Postman](../postman/JobUTT.postman_collection.json) là các nhánh riêng. Chọn đúng token và đơn còn hiệu lực cho từng nhánh.

## 3. Mười câu hỏi phản biện

| Câu hỏi | Gợi ý trả lời |
|---|---|
| 1. Vì sao dùng MongoDB? | CV có chuỗi học vấn và kinh nghiệm phù hợp với mảng nhúng. Các thao tác ảnh hưởng nhiều collection vẫn cần giao dịch. |
| 2. Khi nào nhúng, khi nào tham chiếu? | Tin nhúng thông tin công ty thường đọc. Đơn giữ ID và bản chụp riêng để xem lại thông tin tại lúc nộp. |
| 3. Vì sao cần cả Zod và validator DB? | Zod trả lỗi đầu vào dễ hiểu. Validator bảo vệ cấu trúc khi ghi qua công cụ khác. |
| 4. Hai loại unique khác nhau thế nào? | Khóa ứng viên và tin áp dụng cho mọi đơn. Khóa phút phỏng vấn chỉ áp dụng khi SCHEDULED, nên hủy lịch giải phóng ca. |
| 5. ESR trong chỉ mục là gì? | Đặt điều kiện bằng trước, tiếp đến trường sắp xếp và khoảng giá trị. Kiểm chứng bằng số tài liệu và khóa được đọc. |
| 6. Tìm tiếng Việt không dấu bằng cách nào? | Chuẩn hóa văn bản và truy vấn, chuyển Đ thành d, dùng text index và kiểm tra các từ phổ biến còn lại. |
| 7. Vì sao dùng replica set? | Giao dịch nhiều tài liệu giữ bộ đếm và đơn nhất quán. Cấu hình một node phục vụ demo, chưa có dự phòng khi máy hỏng. |
| 8. Nếu 100 người cùng nộp cho 5 chỗ? | Giao dịch tăng bộ đếm có điều kiện. Trong lần thử, 5 yêu cầu thành công và 95 nhận 409. |
| 9. Oplog bảo đảm điều gì? | Dump toàn cụm ghi các thay đổi trong thời gian sao lưu. Phát lại oplog không bao gồm thay đổi sau khi dump kết thúc. Đối chiếu hash khi dữ liệu đứng yên. |
| 10. Phân quyền có mấy lớp? | API kiểm tra vai trò và doanh nghiệp. Tài khoản MongoDB báo cáo chỉ đọc bốn view. API trả 403 nếu sai phạm vi và MongoDB từ chối đọc collection gốc. |
