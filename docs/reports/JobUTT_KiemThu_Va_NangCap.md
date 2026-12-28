# JobUTT · Kết quả nâng cấp và kiểm thử sau tuần 10

Ngày kiểm thử **27–28/12/2026** trên Windows, Node.js 26.13.0, MongoDB 7.0 chạy replica set một thành viên bằng Docker, trình duyệt Chrome (CI GitHub Actions chạy trên Ubuntu + Node.js 22, run `#52155934934` PASS; Cloud phát hành tại `main @ abf5a40` trên MongoDB Atlas M0 v5 `47.751` docs + Vercel). [Nhật ký 28/12](../benchmarks/c933193-tests.txt), [nhật ký 27/12](../benchmarks/regression-tests.txt), [số đo 191K](../benchmarks/regression-explain.json) và [số đo 500K](../benchmarks/regression-explain-500k.json) đi kèm kết quả.

**Phạm vi dữ liệu.** Các bài kiểm thử tải và hồi quy bên dưới dùng dữ liệu giả trong container riêng. Trong đợt nâng cấp tiếp theo ngày 27/12/2026, CSDL gốc `jobutt_db` đã chạy thành công v4 và v5 sau khi diễn tập theo [quy trình nâng cấp](../DEPLOY_GUIDE.md).

### Biên bản nâng cấp CSDL gốc

- Đã sao lưu nóng với oplog vào `backups/jobutt_backup_20261227_222919.archive.gz` (17.894.360 byte) và tạo tệp SHA-256 đi kèm. Lần phục hồi đầu trên container mới gặp lỗi xác thực lúc tạo chỉ mục sau khi phục hồi tài khoản. Lần phục hồi lại hoàn tất trong 6,8 giây. Hash và số bản ghi trước migration khớp nguồn ở 7 collection nghiệp vụ và changelog.
- Trên bản sao, v4 và v5 chạy thành công. Đã đối chiếu toàn bộ dữ liệu nghiệp vụ với nguồn, kể cả nội dung gốc của lịch trước khi bổ sung khóa phút và chuẩn hóa ca. Đã lưu mốc sau nâng cấp vào `backups/rehearsal_20261227_222919_v5.json`.
- Trên nguồn (nâng cấp v6 ngày 28/12/2026 sau diễn tập trên `jobutt-rehearsal-v6`), cả 6 migration (`v1–v6`) hoàn tất. Kiểm định `191.001` bản ghi, `24` chỉ mục và `4` view đạt (`issues: {}`, `usesIxscan: true`), lưu mốc `backups/rehearsal_20261228_v6.json` và sao lưu nóng hậu v6 `backups/jobutt_backup_20261228_135252.archive.gz`. Tài khoản báo cáo bị chặn khi đọc 7 collection gốc. Container gốc `jobutt-mongo-rs0` healthy sau khi dừng bản sao.

## 1. Kiểm thử lại

| Nhóm | Kết quả |
|---|---|
| Biên dịch | TypeScript backend + `tsconfig.tests.json` và TypeScript + Vite frontend + `tsconfig.e2e.json` đều đạt (exit 0) |
| 191.001 bản ghi | Nạp trong 35,92 giây (có `skills_normalized`). **8 bộ Jest, 47/47 ca đạt**. Hai cấu hình tải đều đạt 4/4 (8/8). Đối chiếu mốc sau thử tải khớp (`baselineMatches: true`) |
| 500.000 bản ghi | Nạp trong 144,10 giây, gồm 104.712 tin và 157.067 đơn. Cùng **8 bộ Jest / 47/47 ca đạt**, 8/8 tình huống tải đạt (`p95 = 381,2 ms` cho 30 `$facet`) và **3 lượt đo median `benchmark:explain` 500K** khớp 6/6 (`Match: true`, exit 0). Đối chiếu mốc khớp |
| Độ phủ Jest | Câu lệnh **84,92%** (1.391/1.638), nhánh **66,01%** (573/868), hàm **95,33%** (184/193), dòng **86,02%** (1.366/1.588). Phạm vi loại trừ scripts, server và khai báo kiểu |
| Trình duyệt | **16/16 ca** dùng API mô phỏng (gồm 401 logout & smoke 5 phân khu 0 lỗi console/CORS). Thêm **1/1 ca** tích hợp Chrome → Vite → Express → MongoDB trên bộ 191.001 bản ghi |
| Toàn vẹn | 7 collection strict (`$jsonSchema` + `$expr` v6), **24 chỉ mục tự tạo**, 4 view đọc được. Tài khoản báo cáo bị từ chối đọc trực tiếp cả 7 collection (`code 13` local / `code 8000` Atlas M0). **100× P1-A & 100× P1-B** đồng thời ghi nhận **0 lịch mồ côi**. |
| API | [OpenAPI](../../backend/docs/openapi.yaml) có 28 đường dẫn và 39 thao tác (đã bổ sung `400 VALIDATION_ERROR` cho `GET /interviews`). [Postman](../postman/JobUTT.postman_collection.json) có **57 yêu cầu / 114 assertions** chạy **100% PASS (0 lỗi)** qua Newman (`npm --prefix backend run test:postman`). |
| CI & Cloud | GitHub Actions `.github/workflows/checks.yml` (Node 22, run `#52155934934` trên PR #13) **PASS 100%** (2m23s). Bản phát hành Cloud `main @ abf5a40` (Atlas M0 `47.751` docs v5 + `https://jobutt.vercel.app` & `jobutt-api`) đã kiểm chứng live 200 OK |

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

## 3. Đo truy vấn trên bộ thử 191.001 & 500.000 bản ghi

| Truy vấn | 191.001 docs (`regression-explain.json`) | 500.000 docs (`regression-explain-500k.json`, 6/6 Match: true) |
|---|---:|---:|
| Q1 · Tin theo điều kiện và ngày | 40.000 → 20 docs · 19,27 → 1,44 ms | 104.712 → 20 docs · 42,82 → 1,79 ms (**23,92x**) |
| Q2 · Đơn theo công ty và trạng thái | 60.000 → 5 docs · 22,74 → 1,03 ms | 157.067 → 5 docs · 108,42 → 0,98 ms (**110,63x**) |
| Q3a · Kỹ năng của tin | 40.000 → 20 docs · 50,48 → 1,80 ms | 104.712 → 20 docs · 56,26 → 1,18 ms (**47,68x**) |
| Q3b · Kỹ năng của CV | 30.000 → 20 docs · 21,12 → 2,51 ms | 78.534 → 20 docs · 38,25 → 0,90 ms (**42,50x**) |
| Q4 · Regex và text | 40.000 → 3.200 docs · 43,14 → 6,96 ms | 104.712 → 8.376 docs · 80,29 → 12,01 ms (**6,69x**, -85,0% time) |
| Q5 · Tìm kiếm và facet | 40.000 → 3.200 docs · 27,55 → 10,91 ms | 104.712 → 8.378 docs · 63,36 → 16,73 ms (**3,79x**, -73,6% time) |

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
