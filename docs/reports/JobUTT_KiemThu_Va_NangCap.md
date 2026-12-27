# JobUTT · Kết quả nâng cấp và kiểm thử sau tuần 10

Ngày kiểm thử **27/12/2026** trên Windows, Node.js 26.13.0, MongoDB 7.0 chạy replica set một thành viên bằng Docker, trình duyệt Chrome. [Nhật ký tóm tắt](../benchmarks/regression-tests.txt) và [số đo truy vấn](../benchmarks/regression-explain.json) đi kèm kết quả. Báo cáo, slide, ảnh và số liệu các tuần trước là tài liệu lịch sử.

**Phạm vi dữ liệu.** Các bài kiểm thử tải và hồi quy bên dưới dùng dữ liệu giả trong container riêng. Trong đợt nâng cấp tiếp theo ngày 27/12/2026, CSDL gốc `jobutt_db` đã chạy thành công v4 và v5 sau khi diễn tập theo [quy trình nâng cấp](../DEPLOY_GUIDE.md).

### Biên bản nâng cấp CSDL gốc

- Đã sao lưu nóng với oplog vào `backups/jobutt_backup_20261227_222919.archive.gz` (17.894.360 byte) và tạo tệp SHA-256 đi kèm. Lần phục hồi đầu trên container mới gặp lỗi xác thực lúc tạo chỉ mục sau khi phục hồi tài khoản. Lần phục hồi lại hoàn tất trong 6,8 giây. Hash và số bản ghi trước migration khớp nguồn ở 7 collection nghiệp vụ và changelog.
- Trên bản sao, v4 và v5 chạy thành công. Đã đối chiếu toàn bộ dữ liệu nghiệp vụ với nguồn, kể cả nội dung gốc của lịch trước khi bổ sung khóa phút và chuẩn hóa ca. Đã lưu mốc sau nâng cấp vào `backups/rehearsal_20261227_222919_v5.json`.
- Trên nguồn, cả hai migration hoàn tất. Kiểm định 191.001 bản ghi, 23 chỉ mục và 4 view đạt, mốc sau nâng cấp khớp bản sao. Tài khoản báo cáo bị chặn khi đọc 7 collection gốc. Các API health, tìm tin và thống kê kỹ năng trả HTTP 200. Container gốc healthy sau khi dừng bản sao.

## 1. Kiểm thử lại

| Nhóm | Kết quả |
|---|---|
| Biên dịch | TypeScript backend và TypeScript + Vite frontend đều đạt |
| 191.001 bản ghi | Nạp trong 22,18 giây. 7 bộ Jest, 34/34 ca đạt. Hai cấu hình tải đều đạt 4/4. Đối chiếu mốc sau thử tải khớp |
| 500.000 bản ghi | Nạp trong 94,41 giây, gồm 104.712 tin và 157.067 đơn. Cùng 34/34 ca đạt và 8/8 tình huống tải đạt. Đối chiếu mốc khớp |
| Độ phủ Jest | Câu lệnh 85,42%, nhánh 63,23%, hàm 94,68%, dòng 86,49%. Phạm vi loại trừ scripts, server và khai báo kiểu |
| Trình duyệt | 11/11 ca dùng API mô phỏng. Thêm 1/1 ca tích hợp Chrome → Vite → Express → MongoDB trên bộ 191.001 bản ghi |
| Toàn vẹn | 7 collection strict, 23 chỉ mục tự tạo, 4 view đọc được. Tài khoản báo cáo bị từ chối đọc trực tiếp cả 7 collection. Không thấy sai lệch liên kết hoặc bộ đếm trong các phép kiểm tra |
| API | [OpenAPI](../../backend/docs/openapi.yaml) có 28 đường dẫn và 39 thao tác. [Postman](../postman/JobUTT.postman_collection.json) có 47 yêu cầu gồm các nhánh thay thế. Đã kiểm tra cú pháp, tham chiếu và nội dung JSON, chưa chạy collection bằng Newman |

Ca tích hợp tạo CV có kinh nghiệm và học vấn, nộp kèm thư, sửa CV, tải lại để xác minh bản sửa rồi đăng nhập HR. HR vẫn xem được kinh nghiệm ban đầu, điểm, ngày học, thư và tin lúc nộp. Ca này chạy sau khi đối chiếu mốc vì có chủ đích thêm dữ liệu. Runner dừng và giải phóng container sau đó.

### Tranh chấp khi ghi và tìm kiếm đồng thời

| Kịch bản | Mặc định | Theo đề cương mục 4.3 |
|---|---|---|
| Cùng nộp vào 5 chỗ | 5/30 thành công, 25 x 409 | 5/100 thành công, 95 x 409 |
| Cùng đặt một ca của HR | 1/20 thành công, 19 x 409 | 1/20 thành công, 19 x 409 |
| Chốt tuyển đồng thời | 3/20 thành công cho 3 suất | 1/20 thành công cho 1 suất |
| 30 lượt tìm trên 191.001 bản ghi | 30 x 200, p95 97,84 ms | 30 x 200, p95 100,62 ms |
| 30 lượt tìm trên 500.000 bản ghi | 30 x 200, p95 229,86 ms | 30 x 200, p95 305,06 ms |

HTTP 409 là xung đột dự kiến. Số đơn, số lịch và số đã tuyển được kiểm tra sau mỗi kịch bản. Hai cách gõ tiếng Việt trả cùng tổng trong mỗi bộ dữ liệu. Thời gian phản hồi phụ thuộc vào máy, cache và mức tải.

## 2. Thay đổi có thể quan sát

- **Quyền truy cập.** Nếu bật yêu cầu xác nhận email, đăng ký trả token rỗng, đăng nhập và phiên cũ chưa xác nhận bị chặn. Mã xác nhận chỉ dùng một lần. Production không trả liên kết xem thử nếu thiếu SMTP. Tin nháp chỉ hiển thị cho người có quyền. Khi ADMIN từ chối công ty, các tin mở của công ty đóng lại.
- **CV và tin đã nộp.** Đơn mới lưu cả hai bản chụp. Ẩn CV hoặc gỡ tin giữ tham chiếu cũ. Với đơn thiếu bản chụp, hệ thống lưu bản CV còn có trước lần sửa hoặc ẩn tiếp theo, đánh dấu `BEFORE_EDIT`. Không thể tái tạo bản gốc đã mất trước đó. Khi chưa có bản chụp, giao diện ghi rõ đang hiển thị CV hiện có.
- **Xử lý đơn.** HR có thể sàng lọc, đề nghị tuyển hoặc từ chối. Ứng viên có thể rút đơn của mình. Đơn kết thúc không chuyển tiếp. Mỗi ứng viên chỉ nộp một lần cho một tin, kể cả sau khi rút. `applied_count` đếm tổng hồ sơ đã nhận. Chốt tuyển kiểm tra số đã tuyển và tự đóng tin khi đủ.
- **Lịch.** Chuẩn hóa ngày theo giờ Việt Nam. Khi đang chờ, mỗi phút từ giờ bắt đầu đến trước giờ kết thúc được giữ cho HR và ứng viên. Hai ca sát nhau hợp lệ. Đổi lịch bị trùng sẽ hoàn tác cả thao tác hủy ca cũ. Hoàn tất cần PASS hoặc FAIL. FAIL từ chối đơn trong cùng giao dịch và chặn tuyển tiếp.
- **Ghi đồng thời.** Gắn HR với doanh nghiệp trong giao dịch. Chỉ mục duy nhất có điều kiện giữ tối đa một CV mặc định. Chặn hạ giới hạn dưới số đã nhận hoặc đã tuyển và chặn mở lại khi chưa đủ điều kiện.
- **Tìm kiếm.** Tin đang nhận đơn phải còn hạn, còn chỗ và chưa gỡ. Giao diện tính cuối ngày theo giờ Việt Nam. Sau khi đổi tên công ty, cập nhật cả thông tin nhúng và văn bản tìm kiếm. Bộ lọc lương dùng phần giao hai khoảng, nên tổng các nhóm có thể vượt số tin duy nhất. `disjunctive=true` cho phép đếm các lựa chọn khác trong cùng một truy vấn.
- **Phễu tuyển dụng.** `interview_rate_pct` là tỷ lệ đơn có ít nhất một lịch COMPLETED trên tổng đơn, gồm cả phỏng vấn không đạt. Tuyển thẳng, lịch hủy và lịch đang chờ không tự tạo lượt phỏng vấn. `scheduled_interviews` chỉ đếm lịch SCHEDULED. API giới hạn theo công ty, phân trang rồi mới ghép thông tin chi tiết qua hai view phụ.

Xem [luồng nghiệp vụ](../diagrams/use-case.md), [lược đồ](../diagrams/schema-7-collections.md), [JSON mẫu](../schemas-sample.json) và [kịch bản bảo vệ](JobUTT_KichBan_Demo_BaoVe.md).

## 3. Đo truy vấn trên bộ thử 191.001 bản ghi

| Truy vấn | Tài liệu đọc trước → sau | Thời gian đo ngoài DB (ms) |
|---|---:|---:|
| Q1 · Tin theo điều kiện và ngày | 40.000 → 20 | 19,27 → 1,44 |
| Q2 · Đơn theo công ty và trạng thái | 60.000 → 5 | 22,74 → 1,03 |
| Q3a · Kỹ năng của tin | 40.000 → 20 | 50,48 → 1,80 |
| Q3b · Kỹ năng của CV | 30.000 → 20 | 21,12 → 2,51 |
| Q4 · Regex và text | 40.000 → 3.200 | 43,14 → 6,96 |
| Q5 · Tìm kiếm và facet | 40.000 → 3.200 | 27,55 → 10,91 |

Cả 6 cặp cho kết quả khớp trong phép đo. Q1–Q3 dùng `$natural` để ép quét trên cùng dữ liệu mà vẫn giữ nguyên chỉ mục. Q4–Q5 so sánh hai cách tìm kiếm, bao gồm thay đổi toán tử truy vấn. Phễu toàn hệ thống có 30.290 nhóm trong lần đo riêng. Năm lần gọi service lấy 10 dòng mất 196, 182, 177, 170 và 169 ms, trung vị 177 ms.

## 4. Sao lưu và phục hồi

Trên một container thử riêng chứa 191.001 bản ghi, lần chạy seed thứ hai bị từ chối và mốc đối chiếu vẫn khớp. Script PowerShell sao lưu toàn cụm với oplog trong 1,63 giây, tạo archive 25.553.339 byte và SHA-256. Phục hồi archive về chính container thử trong 8,37 giây. `db:verify --baseline` xác nhận nội dung BSON, schema, chỉ mục và view khớp. Đây là thời gian thực thi script trên máy thử. Thời gian phục hồi dịch vụ thực tế còn gồm kiểm tra và chuyển kết nối.

## 5. Chạy lại

Sau khi chuẩn bị Docker, dependencies và trình duyệt theo [hướng dẫn](../DEPLOY_GUIDE.md), chạy từ gốc dự án.

```sh
npm --prefix frontend run test:e2e
npm --prefix backend run test:fullstack
npm --prefix backend run test:isolated -- --500k
```

GitHub Actions được cấu hình cho Node.js 22. Phạm vi kiểm thử là môi trường cục bộ. Các tệp Word, PDF và PowerPoint ghi số liệu thời điểm nộp đồ án. Dùng phụ lục này khi trình bày phiên bản mới.
