# JobUTT · Đồng bộ Gemini Web và Antigravity trước bảo vệ

**Bản mã đã kiểm tra ngày 28/12/2026** · Nhánh `dev` · `c933193015b32298daeca07e76f9cf5c66a53f3d` · PR #13. Khi bắt đầu kiểm tra, HEAD trùng với `origin/dev` lưu trên máy và cây làm việc sạch. Các chỉnh sửa bàn giao, README và quy tắc bỏ qua kết quả test được thực hiện sau mốc này.

## Cách dùng trong một vòng kiểm tra

1. **Gemini Web** nhận tệp này, PDF đề cương và những quyết định mới nhất của nhóm. Chạy prompt A. Lưu bảng tiêu chí Gemini trả về để chuyển tiếp nguyên văn.
2. **Antigravity** mở repo local, nhận prompt B và bảng tiêu chí. Chạy kiểm tra độc lập, trả báo cáo kèm bằng chứng và các phát hiện nằm ngoài bảng. Dùng một bản báo cáo cho mỗi lần kiểm tra.
3. **Gemini Web** nhận báo cáo từ Antigravity, bảng ban đầu, báo cáo tổng kết và slide dự kiến trình chiếu. Chạy prompt C để đối chiếu và lập kế hoạch tổng duyệt.
4. **Codex** có thể kiểm tra chéo bằng prompt D trong phiên mới. Gửi đúng phiên bản mã, đề cương và các tiêu chí trước. Sau khi có kết quả độc lập, mới gửi kết luận của hai bên để phân xử điểm khác nhau.

Mỗi lần chuyển kết quả, giữ nguyên mã tiêu chí, SHA, tình trạng thay đổi local, ngày đo và quy mô dữ liệu. Nếu đổi mã, ghi SHA mới và chạy lại những tiêu chí bị ảnh hưởng. Nếu chỉ sửa slide, ghi tên và ngày sửa bản trình chiếu. Gemini Web chỉ có thể đối chiếu tài liệu thực sự được cung cấp. Khi gửi tệp ra ngoài, loại bỏ thông tin đăng nhập, dữ liệu cá nhân, bản sao lưu và log chứa bí mật.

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

## 2. CSDL gốc và bằng chứng phục hồi ngày 27/12/2026

MongoDB 7.0 chạy trên Docker, replica set `rs0`, container `jobutt-mongo-rs0`. Hai migration mới là [v4 – toàn vẹn dữ liệu](../backend/migrations/20261226000001-data-integrity.js) và [v5 – thống kê](../backend/migrations/20261226000002-analytics.js).

| Chỉ tiêu | Trước | Sau |
|---|---:|---:|
| Collection nghiệp vụ | 7 | 7 |
| Migration đã áp dụng | 3 | 6 (`v1–v6`) |
| Chỉ mục tự tạo | 18 | 24 |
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

## 3. Mốc kiểm thử dùng khi đối chiếu

| Phạm vi | Kết quả đã ghi nhận |
|---|---|
| 28/12 · `c933193` · local | Node.js 26.13.0, Chrome, Docker MongoDB 7.0. Build hai ứng dụng và kiểm tra kiểu cho cả test backend và E2E đạt. CI chọn Node.js 22. |
| MongoDB tạm, 191.001 bản ghi | 8 bộ Jest, 47/47 ca đạt (84,92% Stmts · 66,01% Branches · 95,33% Funcs · 86,02% Lines). Hai cấu hình tải đạt 8/8 tình huống. Kiểm định sau thử tải khớp mốc (`24` chỉ mục, `4` view, `baselineMatches: true`). |
| Trình duyệt | 16/16 ca dùng API mô phỏng (gồm 401 logout & smoke 5 phân khu). 1/1 ca tích hợp tạo CV, nộp, sửa CV rồi HR xem bản nộp và tin gốc. |
| Postman & Newman | 57/57 request, 114/114 assertions PASS (0 lỗi) qua `npm --prefix backend run test:postman`. |
| Theo đề cương | Nộp 5/100 thành công, đặt lịch 1/20, chốt 1/20. Số còn lại trả 409. Tìm kiếm 30/30 HTTP 200, p95 147,44 ms trên máy thử. |
| 27/12 · lần đo trước PR #13 | 34 ca backend ở từng quy mô 191.001 và 500.000 bản ghi, 11 ca trình duyệt mô phỏng, 1 ca tích hợp. Số đo 500.000 và benchmark explain thuộc lần này. |

[Nhật ký rút gọn ngày 28/12](benchmarks/c933193-tests.txt) · [Biên bản nâng cấp & nghiệm thu v6](reports/JobUTT_KhacPhuc_P1_P2_Va_NghiemThu.md) · [Biên bản ngày 27/12](reports/JobUTT_KiemThu_Va_NangCap.md). Bộ Postman hiện có **57 yêu cầu / 114 assertions** chạy tự động qua `npm --prefix backend run test:postman`. Mốc baseline v6 trên CSDL local lưu tại `backups/rehearsal_20261228_v6.json`.

## 4. Cách kiểm tra lại

Chạy từ thư mục gốc sau khi chuẩn bị dependencies, Docker và trình duyệt theo [hướng dẫn môi trường](DEPLOY_GUIDE.md). Nếu dùng Chrome hệ thống trên Windows, đặt `$env:PLAYWRIGHT_CHANNEL='chrome'` trong phiên PowerShell.

```powershell
git status --short --branch
git diff --stat
git ls-files --others --exclude-standard
npm --prefix backend run build
npm --prefix frontend run build
./backend/node_modules/.bin/tsc.cmd -p backend/tsconfig.tests.json --noEmit
./frontend/node_modules/.bin/tsc.cmd -p frontend/tsconfig.e2e.json --noEmit
npm --prefix frontend run test:e2e
npm --prefix backend run test:fullstack
npm --prefix backend run test:isolated -- --500k
```

Trên Linux và macOS, bỏ đuôi `.cmd` ở hai lệnh TypeScript. `test:fullstack` tạo MongoDB riêng, chạy migration, seed, kiểm định, Jest, hai cấu hình tải, so sánh mốc rồi chạy trình duyệt tích hợp. Lệnh `--500k` chạy lại phần backend ở quy mô lớn. Nếu cần kiểm tra CSDL gốc, xác minh đúng đích trước khi chạy `npm --prefix backend run db:verify` ở chế độ chỉ đọc.

## 5. Tài liệu tra cứu

- [Biên bản nâng cấp và kiểm thử](reports/JobUTT_KiemThu_Va_NangCap.md) · [Nhật ký kiểm thử](benchmarks/regression-tests.txt) · [Benchmark explain](benchmarks/regression-explain.json)
- [Luồng nghiệp vụ và quyền](diagrams/use-case.md) · [Schema và chỉ mục](diagrams/schema-7-collections.md) · [JSON mẫu](schemas-sample.json)
- [OpenAPI](../backend/docs/openapi.yaml) · [Postman](postman/JobUTT.postman_collection.json) · [GitHub Actions](../.github/workflows/checks.yml)
- [Kế hoạch 10 tuần](PHAN_CONG.md) · [Đề cương](Nhom1_DeCuongChiTiet_DT3_JobUTT.pdf) · [Kịch bản bảo vệ](reports/JobUTT_KichBan_Demo_BaoVe.md)

## 6. Prompt có thể sao chép

### A · Gemini Web lập tiêu chí từ đề cương

```text
Bạn phụ trách kế hoạch và phản biện đồ án CSDL JobUTT. Đọc đề cương đính kèm, quyết định trong cuộc trò chuyện và tài liệu bàn giao. Trước tiên liệt kê tài liệu thực sự đọc được. Trích từng yêu cầu có thể kiểm chứng, gắn mã ổn định YC-01, YC-02… và ghi mục hoặc trang nguồn. Phân biệt yêu cầu bắt buộc, mục tiêu nhóm tự đặt và đề xuất bổ sung. Khi có mâu thuẫn, ghi cả hai nguồn và câu hỏi cần xác nhận. Chỉ coi thay đổi là đã duyệt nếu có căn cứ.

Trả một bảng Markdown chuyển thẳng cho Antigravity gồm mã, nguồn, yêu cầu, điều kiện đạt có thể quan sát, dữ liệu cần chuẩn bị, bằng chứng cần thu và ảnh hưởng tới buổi bảo vệ. Ưu tiên giao dịch, chỉ mục, ràng buộc, phân quyền, truy vấn, phục hồi và kịch bản demo. Ví dụ với 100 lượt nộp cho 5 chỗ, cần kiểm tra cả phản hồi HTTP, số đơn thực và bộ đếm sau giao dịch. Để trống kết quả thực chạy. Không dùng số liệu cũ làm tiêu chí bắt buộc nếu đề cương không quy định.
```

### B · Antigravity kiểm tra repo và trả kết quả cho Gemini

```text
Hãy kiểm tra độc lập JobUTT bằng tiếng Việt. Bảng tiêu chí của Gemini được dán cuối prompt. Đọc đề cương gốc, kiểm tra xem bảng có bỏ sót yêu cầu nào và giữ nguyên mã YC. Đọc docs/BAN_GIAO_ANTIGRAVITY.md để biết cách chạy. Ghi nhánh, SHA đầy đủ, git status, thay đổi chưa commit và tệp chưa theo dõi, phiên bản Node, Docker, trình duyệt và ngày chạy. Nếu SHA khác mốc bàn giao, ghi rõ phần đã thay đổi.

Lượt này chỉ kiểm tra và trả báo cáo. Dùng runner cô lập cho mọi thao tác ghi. CSDL gốc jobutt_db chỉ được đọc. Không seed, migrate, restore, stress hoặc xóa volume gốc. Giữ nguyên mã nguồn và lịch sử Git. Không xuất dữ liệu cá nhân, .env, token, archive. Không gửi email thật hay triển khai.

1. Chạy build, kiểm tra kiểu, Playwright mô phỏng, test:fullstack và test:isolated -- --500k theo mục 4. Xác nhận đúng DB tạm, trạng thái thoát và kết quả từng bước. Đánh dấu BỊ CHẶN nếu thiếu điều kiện, ghi lỗi cụ thể. Không điền số liệu từ lần trước vào kết quả mới.
2. Đối chiếu từng YC với mã nguồn và hành vi. Thử cả thành công, từ chối sai quyền, lỗi giữa giao dịch và yêu cầu đồng thời. Kiểm tra hai công ty khác nhau, CV cũ, sửa CV sau nộp, lịch sát giờ và chồng giờ, FAIL rồi chốt, rút đơn, đủ quota, đổi tên công ty, tin hết hạn, thống kê và bộ đếm. Xác nhận dữ liệu sau rollback. Đánh giá khả năng phục hồi bằng bằng chứng có ngày và phạm vi rõ ràng.
3. Đối chiếu báo cáo, slide, sơ đồ, Swagger, Postman và giao diện. Nêu trang hoặc slide sai nếu đọc được. Tổng duyệt kịch bản bảo vệ bằng tài khoản demo trong môi trường riêng, bấm giờ và ghi bước có thể thất bại. Phân biệt các thao tác đã làm trực tiếp với nhận xét qua đọc mã.
4. Rà các thư mục và tệp thừa. Với mỗi ứng viên dọn, kiểm tra import, đường dẫn động, npm, CI, Docker, deploy, tài liệu, khả năng tái tạo và tác động nếu bỏ. Chỉ đề xuất, không xóa trong lượt đánh giá.

Trả một báo cáo Markdown để chuyển sang Gemini. Đầu báo cáo ghi SHA và phạm vi. Mỗi dòng gồm YC, điều kiện đạt, thực tế, ĐẠT / CHƯA ĐẠT / BỊ CHẶN / CHƯA KIỂM TRA, lệnh hoặc file:dòng, trích log ngắn. Không suy ra tất cả tiêu chí đạt từ tổng số test. Với lỗi đã tái hiện, ghi cách tái hiện, ảnh hưởng, mức ưu tiên, cách sửa và phép thử lại. Tách nghi vấn chưa tái hiện. Kết luận có thể bảo vệ ngay hay còn điều kiện gì, nêu ba việc ưu tiên và trả một đoạn tóm tắt để tôi dán sang Gemini.

BẢNG TIÊU CHÍ GEMINI
[Dán toàn bộ bảng ở đây]
```

### C · Gemini Web đối chiếu kết quả và tổng duyệt

```text
Dùng lại bảng YC đã lập. Tôi gửi báo cáo Antigravity, slide và báo cáo đồ án. Hãy kiểm tra SHA, ngày, môi trường và quy mô của từng số đo. Chỉ đánh dấu đạt khi bằng chứng đáp ứng tiêu chí. Với điểm mâu thuẫn, trích hai nguồn và viết một yêu cầu kiểm tra lại cụ thể cho Antigravity. Không tự điền kết quả còn thiếu.

Trả bảng YC đã cập nhật, danh sách sửa trước bảo vệ theo mức ảnh hưởng, các câu cần sửa theo trang báo cáo hoặc số slide, và kịch bản demo 10–12 phút có phân vai, dữ liệu đầu vào, kết quả cần thấy, phương án dự phòng. Soạn 10 câu phản biện khó kèm câu trả lời ngắn, căn cứ kiểm chứng và giới hạn cần thừa nhận. Chốt rõ điều kiện còn thiếu để sẵn sàng bảo vệ.
```

### D · Codex kiểm tra chéo trong phiên mới

```text
Đọc đề cương và bảng YC. Trước khi xem kết luận cũ, hãy tự xác định các quy tắc dữ liệu phải luôn đúng, chọn các tình huống dễ làm sai chúng và kiểm chứng trên đúng SHA đã gửi. Chỉ dùng MongoDB tạm cho thao tác ghi. Báo cáo bằng chứng, mức ảnh hưởng và điểm chưa kiểm tra. Sau đó đối chiếu báo cáo Antigravity tôi cung cấp, giải thích khác biệt bằng phép thử có thể lặp lại. Lượt này chỉ rà soát, không chỉnh mã.
```
