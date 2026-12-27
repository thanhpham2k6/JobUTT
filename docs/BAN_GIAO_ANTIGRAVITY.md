# JobUTT · Bàn giao dự án cho Antigravity

**Mốc bàn giao ngày 27/12/2026** · Nhóm 1 · Lớp 75DCHT21 · Đề tài 3

Đợt nâng cấp local đã hoàn tất. CSDL gốc `jobutt_db` đã lên v5. Sau nâng cấp, cả 191.001 bản ghi nghiệp vụ khớp với bản sao đã diễn tập. Các số liệu dưới đây ghi nhận lần kiểm thử ngày 27/12/2026 để đối chiếu khi kiểm tra lại.

**Mở đúng thư mục làm việc JobUTT trên máy.** Khi bàn giao, nhánh `dev` có HEAD `a33ddbc` cùng nhiều thay đổi chưa commit và tệp mới chưa được Git theo dõi. Trong đó có hai migration, bộ kiểm thử và cấu hình CI. Nếu chỉ có bản clone từ GitHub, hãy xác minh các tệp này trước khi đánh giá.

## 1. Những thay đổi cần kiểm tra

| Phạm vi | Hành vi mong đợi |
|---|---|
| Tài khoản và quyền | Khi bắt buộc xác nhận email, chỉ cấp JWT sau xác nhận. Mã dùng một lần. Production xử lý lỗi SMTP mà không lộ URL xác nhận. HR chỉ xử lý hồ sơ của công ty mình. |
| Doanh nghiệp và tin | Một HR chỉ gắn với một công ty khi có nhiều yêu cầu đồng thời. Từ chối doanh nghiệp đóng các tin đang mở. Đổi tên cập nhật cả thông tin nhúng và dữ liệu tìm kiếm. |
| CV và đơn | Mỗi ứng viên có tối đa một CV mặc định. Đơn mới giữ `resume_snapshot` và `job_snapshot`. HR xem được bản đã nộp và thư ứng tuyển. Ẩn CV hoặc gỡ tin vẫn giữ liên kết lịch sử. |
| Trạng thái | HR sàng lọc, đề nghị tuyển, từ chối hoặc chốt tuyển. Ứng viên rút đơn của mình. Đơn kết thúc không chuyển tiếp. Mỗi ứng viên chỉ nộp một lần cho một tin, kể cả sau khi rút. |
| Phỏng vấn | Dùng ngày theo giờ Việt Nam. Chặn ca giao nhau cho cả HR và ứng viên, cho phép hai ca sát nhau. Đổi lịch lỗi phải giữ ca cũ. Kết quả FAIL chuyển đơn sang REJECTED và chặn tuyển tiếp. |
| Chỉ tiêu | Chặn hạ giới hạn dưới số đã nhận hoặc đã tuyển. Chốt đủ người tự đóng tin. Giao dịch thất bại phải hoàn tác bộ đếm. |
| Tìm việc | Loại tin hết hạn, đủ hồ sơ hoặc đủ người khỏi kết quả đang nhận đơn. Đếm lương theo khoảng giao nhau. Tìm có dấu và không dấu cho tổng tương ứng. |
| Báo cáo | Phân trang trước khi ghép chi tiết. Tỷ lệ phỏng vấn tính theo số đơn có ít nhất một lịch COMPLETED chia cho tổng đơn. Lịch chờ được đếm riêng. |
| Dữ liệu mẫu và vận hành | Seed mặc định từ chối nạp chồng. Reset cần xác nhận tên DB demo hoặc test. Công cụ kiểm định đối chiếu liên kết, bộ đếm, nội dung BSON, schema, chỉ mục và view. |

**Giới hạn với hồ sơ cũ.** Nếu đơn thiếu bản chụp, lần sửa hoặc ẩn CV tiếp theo sẽ lưu bản còn có và đánh dấu `BEFORE_EDIT`. Bản này có thể khác bản đã nộp. Giao diện cần hiển thị đúng nguồn của CV. Đơn cũ cũng có thể thiếu bản chụp tin.

## 2. CSDL gốc và bằng chứng phục hồi

MongoDB 7.0 chạy trên Docker, replica set `rs0`, container `jobutt-mongo-rs0`. Hai migration mới là [v4 – toàn vẹn dữ liệu](../backend/migrations/20261226000001-data-integrity.js) và [v5 – thống kê](../backend/migrations/20261226000002-analytics.js).

| Chỉ tiêu | Trước | Sau |
|---|---:|---:|
| Collection nghiệp vụ | 7 | 7 |
| Migration đã áp dụng | 3 | 5 |
| Chỉ mục tự tạo | 18 | 23 |
| View | 2 | 4 |
| Bản ghi nghiệp vụ | 191.001 | 191.001 |

Đã sao lưu nóng kèm oplog và kiểm tra SHA-256. Lần phục hồi đầu trên container riêng gặp lỗi xác thực khi tạo chỉ mục. Lần chạy lại hoàn tất trong 6,8 giây. Trước khi thử migration, hash và số lượng của bảy collection nghiệp vụ cùng changelog khớp với nguồn.

Sau diễn tập, đã đối chiếu bản sao với dữ liệu ban đầu, kể cả giá trị lịch cũ trước khi chuẩn hóa. Sau khi áp dụng lên gốc, `db:verify` trả `PASS` và `baselineMatches: true`. Tài khoản báo cáo đọc được bốn view và bị chặn khi đọc trực tiếp cả bảy collection. Ba API health, tìm việc và thống kê kỹ năng trả HTTP 200. Docker báo `healthy`.

Các tệp sau nằm trên máy bàn giao trong `backups/`. Giữ archive và thông tin tài khoản ngoài Git.

| Tệp | Mục đích |
|---|---|
| `jobutt_backup_20261227_222919.archive.gz` | Bản sao trước nâng cấp, 17.894.360 byte |
| `jobutt_backup_20261227_222919.archive.gz.sha256` | Kiểm tra archive |
| `rehearsal_20261227_222919_v5.json` | Mốc sau diễn tập v5. Nếu đã phát sinh giao dịch mới, cần giải thích chênh lệch theo thời điểm ghi dữ liệu. |

## 3. Kết quả kiểm thử đã ghi nhận

Windows, Node.js 26.13.0, Chrome và MongoDB 7.0. Dự án và CI chọn Node.js 22. Các bài ghi dữ liệu và kiểm thử tải dùng container tạm.

| Hạng mục | Kết quả |
|---|---|
| Build | Backend TypeScript và frontend TypeScript + Vite đều đạt |
| Jest + Supertest | 7 bộ, 34/34 ca đạt trên từng quy mô 191.001 và 500.000 bản ghi |
| Playwright | 11/11 ca dùng API mô phỏng và 1/1 ca tích hợp Chrome → Vite → Express → MongoDB |
| Tải đồng thời | 16/16 tình huống đạt trên hai quy mô, hai cấu hình tải. Mốc dữ liệu trước và sau khớp |
| Độ phủ backend | Câu lệnh 85,42%, nhánh 63,23%, hàm 94,68%, dòng 86,49% |
| API | 28 đường dẫn, 39 thao tác HTTP, 47 yêu cầu Postman. Đã kiểm tra cú pháp và tham chiếu |
| Benchmark | 6/6 cặp truy vấn có kết quả khớp. Q1 đọc 20 thay cho 40.000 tài liệu. Q4 và Q5 so sánh regex với text search |

Theo đề cương, 100 lượt ứng tuyển cho 5 chỗ có 5 thành công, 20 lượt đặt cùng ca có 1 thành công, 20 lượt chốt cho 1 suất có 1 thành công. Các yêu cầu vượt giới hạn nhận HTTP 409. Cả 30 lượt tìm kiếm đồng thời trả HTTP 200. Với cấu hình này, p95 đạt 100,62 ms trên 191.001 bản ghi và 305,06 ms trên 500.000 bản ghi.

Ca tích hợp xác nhận ứng viên tạo CV, nộp hồ sơ rồi sửa CV gốc. HR vẫn đọc được nội dung ban đầu cùng thư và tin lúc nộp.

**Phần còn cần xác minh riêng** gồm GitHub Actions trên máy chủ, triển khai cloud, email SMTP thật và chạy Postman bằng Newman. Word, PDF và slide lưu số liệu thời điểm nộp đồ án. Khi đối chiếu phiên bản hiện tại, ưu tiên biên bản nâng cấp và nhật ký bên dưới.

## 4. Cách kiểm tra lại

Chạy từ thư mục gốc sau khi chuẩn bị dependencies, Docker và trình duyệt theo [hướng dẫn môi trường](DEPLOY_GUIDE.md). Nếu dùng Chrome hệ thống trên Windows, đặt `$env:PLAYWRIGHT_CHANNEL='chrome'` trong phiên PowerShell.

```sh
git status --short --branch
git diff --stat
git ls-files --others --exclude-standard
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix frontend run test:e2e
npm --prefix backend run test:fullstack
npm --prefix backend run test:isolated -- --500k
```

`test:fullstack` tạo MongoDB riêng, chạy migration, seed, kiểm định, Jest, hai cấu hình tải, so sánh mốc rồi chạy trình duyệt tích hợp. Lệnh `--500k` chạy lại phần backend ở quy mô lớn. Nếu cần kiểm tra CSDL gốc, xác minh đúng đích trước khi chạy `npm --prefix backend run db:verify` ở chế độ chỉ đọc.

## 5. Tài liệu tra cứu

- [Biên bản nâng cấp và kiểm thử](reports/JobUTT_KiemThu_Va_NangCap.md) · [Nhật ký kiểm thử](benchmarks/regression-tests.txt) · [Benchmark explain](benchmarks/regression-explain.json)
- [Luồng nghiệp vụ và quyền](diagrams/use-case.md) · [Schema và chỉ mục](diagrams/schema-7-collections.md) · [JSON mẫu](schemas-sample.json)
- [OpenAPI](../backend/docs/openapi.yaml) · [Postman](postman/JobUTT.postman_collection.json) · [GitHub Actions](../.github/workflows/checks.yml)
- [Kế hoạch 10 tuần](PHAN_CONG.md) · [Đề cương](Nhom1_DeCuongChiTiet_DT3_JobUTT.pdf) · [Kịch bản bảo vệ](reports/JobUTT_KichBan_Demo_BaoVe.md)

## 6. Prompt gửi Antigravity

```text
Hãy tiếp quản và kiểm tra độc lập dự án JobUTT trong workspace hiện tại. Trả lời bằng tiếng Việt. Đọc docs/BAN_GIAO_ANTIGRAVITY.md trước, sau đó đối chiếu đề cương, biên bản nâng cấp, mã nguồn, migration và nhật ký kiểm thử được liên kết trong tệp.

Kiểm tra nhánh, HEAD, git diff và cả các tệp chưa được Git theo dõi. Xác nhận workspace có hai migration v4, v5 và các bộ test mới. Nếu thiếu, hãy ghi rõ phạm vi phiên bản đang kiểm tra. Bảo toàn toàn bộ thay đổi local.

CSDL gốc jobutt_db đã lên v5. Chỉ đọc khi kiểm tra CSDL này. Không seed, reset, restore, chạy lại migration, xóa volume hoặc chạy thử tải trên CSDL gốc. Dùng container tạm do runner tạo cho mọi kiểm thử ghi. Bảo mật .env, token, tài khoản và archive.

Hãy thực sự chạy các lệnh build và test ở mục 4 khi môi trường cho phép. Ghi phiên bản môi trường, kết quả thực đo, lỗi và phần bị chặn. Đối chiếu kết quả mới với biên bản cũ. Kiểm tra thêm những trường hợp bộ test có thể bỏ sót, nhất là dữ liệu cũ thiếu bản chụp, lịch giao nhau và đổi lịch thất bại, chốt tuyển đồng thời, phân quyền giữa hai doanh nghiệp, xác nhận email, bộ đếm tìm kiếm và công thức thống kê. Đối chiếu API thực tế với giao diện, OpenAPI và Postman.

Ở lượt này chỉ đánh giá và báo cáo. Giữ nguyên mã nguồn, cấu hình và lịch sử Git. Không commit, push hoặc deploy. Báo cáo trong chat, xếp phát hiện theo P0–P3. Với mỗi lỗi, nêu đường dẫn và dòng mã, cách tái hiện, kết quả mong đợi và thực tế, ảnh hưởng, hướng sửa và ca kiểm thử cần bổ sung. Phân biệt lỗi đã tái hiện với nghi vấn khi đọc mã. Kết luận mức độ sẵn sàng nghiệm thu local và các hạng mục còn thiếu trước khi triển khai. Nếu không tìm thấy lỗi, nêu phạm vi đã kiểm chứng và phần chưa kiểm tra.
```
