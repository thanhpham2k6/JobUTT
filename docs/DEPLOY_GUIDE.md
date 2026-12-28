# Triển khai và nâng cấp JobUTT

Các lệnh sau chạy từ gốc dự án. Dùng Node.js 22, npm và Docker có hỗ trợ Linux container. [Kết quả kiểm thử và giới hạn](reports/JobUTT_KiemThu_Va_NangCap.md) ghi rõ phạm vi đã xác minh.

## 1. Kiểm tra code mà không dùng dữ liệu hiện có

```sh
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run build
npm --prefix frontend run build
npm --prefix backend run test:isolated
```

Runner tạo MongoDB 7.0 rs0 riêng với cổng loopback ngẫu nhiên, sinh tài khoản thử, chạy 6 migration (`v1–v6`), seed, kiểm định (`24` chỉ mục, `4` view), Jest (`8` suites / `47` tests), hai bộ thử tải rồi đối chiếu và dừng container. Chạy thêm `npm --prefix backend run test:postman` để chạy tuần tự 57 request Newman (114 assertions). Docker cần lấy được image `mongo:7.0`. Jest trực tiếp và stress chỉ chạy trên `jobutt_test` hoặc `jobutt_test_*` cục bộ.

Để kiểm tra cả trình duyệt, cài Chromium bằng `npx playwright install chromium` từ thư mục `frontend` hoặc đặt `$env:PLAYWRIGHT_CHANNEL='chrome'` trong PowerShell khi máy có Chrome. Chạy từ gốc dự án.

```sh
npm --prefix frontend run test:e2e
npm --prefix backend run test:fullstack
```

Lệnh đầu dùng API mô phỏng. Lệnh sau chạy lại quy trình cô lập rồi mở Express và Vite riêng để kiểm tra ứng viên nộp và sửa CV, HR xem đúng bản nộp. Giữ cổng 4177 trống. Dữ liệu tạo thêm trong bước này nằm trong container dùng một lần.

## 2. Nâng cấp CSDL đang sử dụng

**Không seed lại, không xóa volume.** Mã mới cần hai migration v4 và v5 sau ba migration ban đầu. Trước khi đưa vào sử dụng, diễn tập trên bản sao độc lập.

1. Kiểm tra đúng máy chủ, cổng, tên DB, phiên bản migration và dung lượng trống. Dừng các tác vụ ghi trong lúc lấy mốc đối chiếu và trong cửa sổ nâng cấp. Lưu phiên bản mã đang chạy và cấu hình ở nơi riêng.
2. Với Docker cục bộ, cấp `MONGO_ADMIN_PASSWORD` cho phiên shell bằng kho bí mật hoặc nhập kín. Có thể đặt `MONGO_ADMIN_USER` nếu tên khác `admin`. Dùng PowerShell 7 như sau.

```powershell
$env:MONGO_ADMIN_PASSWORD = Read-Host 'Mật khẩu quản trị MongoDB' -MaskInput
./scripts/backup-mongo.ps1 -ContainerName jobutt-mongo-rs0
```

Giữ cả archive và tệp `.sha256` ở kho được bảo vệ ngoài máy. Dump có oplog chứa nhiều DB và thông tin tài khoản. Với dịch vụ quản lý, dùng chức năng snapshot và khôi phục sang cụm riêng của nhà cung cấp.

3. Chuẩn bị một replica set tạm trống có xác thực, dùng volume khác. Chỉ định rõ tên container **bản sao** và tệp vừa tạo. Lệnh dưới dùng `--drop` thay thế các collection cùng tên trên đích, kể cả DB khác trong archive. Chỉ chạy khi đã xác minh đích có thể bỏ đi.

```powershell
./scripts/restore-mongo.ps1 -ArchivePath ./backups/<ten-ban-sao>.archive.gz -ContainerName jobutt-restore-test -ConfirmContainer jobutt-restore-test
Remove-Item Env:MONGO_ADMIN_PASSWORD
```

Bản Bash dùng `MONGO_CONTAINER_NAME` và `CONFIRM_RESTORE_CONTAINER` trùng nhau. Phục hồi một namespace không phát lại oplog. Nếu thiếu checksum của bản sao cũ, phải kiểm tra nguồn và tính toàn vẹn riêng.

4. Trỏ cả ba URI sang **bản sao**, kể cả `authSource` phù hợp. Trước khi nâng cấp, đối chiếu số lượng, nội dung, quyền và metadata bằng công cụ tương ứng với phiên bản nguồn. Với hai DB cùng phiên bản v5, dùng `db:verify -- --write-baseline=<tep-moi.json>` ở nguồn và `db:verify -- --baseline=<tep-moi.json>` ở đích. Chọn đường dẫn riêng ngoài Git. Mốc cũ sẽ khác sau migration vì chỉ mục, lịch và view thay đổi.
5. Chạy lần lượt trên bản sao và dừng khi có lỗi.

```sh
npm --prefix backend run migrate:status
npm --prefix backend run migrate:up
npm --prefix backend run db:verify
```

v4 kiểm tra nhiều CV mặc định, ca sai định dạng và lịch đang chờ bị chồng giờ. Nếu có xung đột, đối chiếu ID với chủ dữ liệu để chọn đúng CV hoặc lịch. Migration giữ giá trị lịch cũ trong `legacy_slot` khi cần chuẩn hóa, rồi tạo chỉ mục bên ngoài giao dịch. v5 cập nhật thống kê, quyền view và chỉ mục. Các bản ghi lịch sử thiếu liên kết, sai bộ đếm hoặc sai kết quả cần xử lý theo hồ sơ gốc. Không tự động suy đoán nội dung bị mất.

6. Sau khi xác nhận bản sao đạt, sao lưu lại nguồn nếu đã có thay đổi. Chạy bước 5 trên đích triển khai trong thời gian ngừng ghi rồi cập nhật API và web. Kiểm tra đăng nhập, tìm tin và quyền báo cáo trước khi mở lại. Nếu có lỗi, giữ nguyên nguồn, phục hồi vào cụm khác, kiểm tra rồi chuyển lại mã và URI tương thích. Không dùng `migrate:down` để thay thế phục hồi dữ liệu.

## 3. Máy phát triển mới với CSDL trống

- Dùng `docker compose -f docker/docker-compose.yml up -d` và đợi `docker compose -f docker/docker-compose.yml ps` báo healthy. Compose dùng volume cố định `jobutt_mongo_data`. Nếu volume có sẵn, làm theo mục 2.
- Chỉ tạo `backend/.env` từ `backend/.env.example` nếu chưa có tệp. Thay JWT_SECRET bằng bí mật riêng. Các giá trị MongoDB mẫu chỉ dùng ở máy phát triển. Đặt `SEED_ADMIN_PASSWORD` và, nếu cần đăng nhập demo, `SEED_DEMO_PASSWORD` (ít nhất 10 ký tự, tối đa 72 byte). Bỏ trống theo nghĩa không khai báo `SEED_SHARED_PASSWORD` để sinh bí mật ngẫu nhiên.
- Chạy `npm --prefix backend run migrate:up` rồi `npm --prefix backend run seed:scale` một lần. Dùng `-- --scale 0.25` nếu muốn bộ nhỏ. Khi chỉ cần ADMIN, dùng `seed:admin`. Script giữ ADMIN đang hoạt động, từ chối nạp chồng lên dữ liệu khác. Seed bị chặn ở production. Chỉ DB demo/test mới hỗ trợ `--reset` hoặc `--clear` kèm `--confirm` đúng tên DB. Các thao tác này xóa toàn bộ dữ liệu trong 7 collection đích, chỉ giữ ADMIN đã chọn.
- Chạy `npm --prefix backend run dev` và `npm --prefix frontend run dev` trong hai terminal. Mở [web](http://localhost:5173), [Swagger](http://localhost:5000/api/docs) và [health](http://localhost:5000/api/health).

## 4. Atlas, Render và Vercel

- Dùng replica set hỗ trợ giao dịch, view, validator và phân quyền cần thiết. Giới hạn mạng theo nguồn truy cập. Khi kiểm định, đặt `SEED_ADMIN_EMAIL` đúng địa chỉ ADMIN đang hoạt động. Cả ba URI phải trỏ cùng cụm và DB `jobutt_*`. Chỉ cấp `MONGO_ADMIN_URI` cho tác vụ quản trị. Tài khoản ứng dụng dùng `readWrite` trên DB dự án.
- Tài khoản báo cáo chỉ cần `find` trên `v_recruitment_funnel`, `v_hot_skills_stats`, `v_report_jobs`, `v_report_interviews`. Không cấp `read` toàn DB. Khi quản lý role bên ngoài, cấp trước quyền trên bốn view rồi đặt `MONGO_REPORT_ROLE_MANAGED=external` cho migration. Kiểm tra bằng `db:verify` với đúng tài khoản.
- Backend theo `render.yaml`, build `npm ci && npm run build`, chạy `npm start`. Đặt `NODE_ENV=production`, hai URI ứng dụng và báo cáo, JWT_SECRET riêng, `CORS_ORIGIN` và `FRONTEND_URL` theo tên miền web thực. Kiểm tra SMTP và đường dẫn xác nhận trước khi bật `REQUIRE_EMAIL_VERIFICATION=true`. Khi bật, tài khoản chưa xác nhận kể cả phiên cũ sẽ bị chặn. Không đưa bí mật seed lên dịch vụ.
- Web dùng thư mục `frontend`, build `npm run build`, đầu ra `dist`. Đặt `VITE_API_BASE_URL` tới URL HTTPS của backend kết thúc bằng `/api` rồi build lại. Kiểm tra tải lại trực tiếp trang con, CORS, email và ba vai trò trên môi trường thử trước khi mở cho người dùng.
