# Hạ tầng CSDL — MongoDB 7.0 Replica Set `rs0`

> Đầu ra Tuần 2 · Người phụ trách: Phạm Văn Thanh
> Replica Set là **bắt buộc** để dùng Multi-document ACID Transaction (Tuần 5).

> [!WARNING]
> Mật khẩu và keyFile trong thư mục này **chỉ dùng cho môi trường học tập / phát triển**. Không dùng lại cho môi trường thật.

## 1. Thành phần

| File | Vai trò |
| --- | --- |
| `docker-compose.yml` | Service `mongodb` (image `mongo:7.0`, container `jobutt-mongo-rs0`, cổng `27017`), sinh keyFile, chạy `mongod --replSet rs0`, healthcheck tự `rs.initiate()` |
| `init-users.js` | Chạy một lần khi volume trống: tạo `jobutt_app_rw`, custom role `readJobuttViewsOnly`, `jobutt_report_ro` trong `jobutt_db` |

## 2. Tài khoản

| Tài khoản | Mật khẩu | `authSource` | Role | Quyền |
| --- | --- | --- | --- | --- |
| `admin` | `AdminPassword123` | `admin` | `root` | Toàn quyền — chỉ để quản trị hạ tầng |
| `jobutt_app_rw` | `AppPassword123` | `jobutt_db` | `readWrite@jobutt_db` | Backend đọc/ghi mọi collection |
| `jobutt_report_ro` | `ReportPassword123` | `jobutt_db` | `readJobuttViewsOnly` | Chỉ `find` trên `v_recruitment_funnel`, `v_hot_skills_stats` |

## 3. Yêu cầu

- Docker Desktop (Windows/macOS) hoặc Docker Engine + Compose v2 (Linux).
- Cổng `27017` trên máy **chưa bị chiếm** (tắt dịch vụ MongoDB cài sẵn nếu có: `net stop MongoDB` trên Windows).
- Tùy chọn: [`mongosh`](https://www.mongodb.com/try/download/shell) và [MongoDB Compass](https://www.mongodb.com/try/download/compass) cài trên máy host. Nếu không có, dùng `docker exec` như các lệnh bên dưới.

## 4. Khởi chạy & vận hành

Chạy từ **thư mục gốc dự án**:

```bash
# Khởi chạy (lần đầu sẽ tải image mongo:7.0)
docker compose -f docker/docker-compose.yml up -d

# Theo dõi trạng thái — đợi cột STATUS hiện "(healthy)" (khoảng 30–60 giây)
docker compose -f docker/docker-compose.yml ps

# Xem log
docker compose -f docker/docker-compose.yml logs -f mongodb

# Dừng (giữ dữ liệu)
docker compose -f docker/docker-compose.yml down

# Reset sạch: xóa luôn volume dữ liệu -> lần chạy sau init-users.js sẽ chạy lại
docker compose -f docker/docker-compose.yml down -v
```

> [!IMPORTANT]
> `init-users.js` **chỉ chạy khi volume `jobutt_mongo_data` trống**. Sửa file này xong phải `down -v` rồi `up -d` lại mới có hiệu lực.

## 5. Chuỗi kết nối (MongoDB Compass / Backend)

```text
# Quản trị (admin)
mongodb://admin:AdminPassword123@localhost:27017/?authSource=admin&replicaSet=rs0

# Ứng dụng Backend (dùng trong .env của backend ở Tuần 3–4)
mongodb://jobutt_app_rw:AppPassword123@localhost:27017/jobutt_db?authSource=jobutt_db&replicaSet=rs0

# Báo cáo (chỉ đọc 2 View)
mongodb://jobutt_report_ro:ReportPassword123@localhost:27017/jobutt_db?authSource=jobutt_db&replicaSet=rs0
```

> Member của `rs0` được khai báo là `localhost:27017`, nên client trên máy host kết nối bằng `replicaSet=rs0` bình thường. Nếu gặp lỗi chọn server, thêm `&directConnection=true`.

## 6. Kiểm chứng

Các lệnh dưới đây chạy `mongosh` **bên trong container**, nên máy host không cần cài `mongosh`.

### 6.1. Trạng thái Replica Set

```bash
docker exec jobutt-mongo-rs0 mongosh -u admin -p AdminPassword123 --authenticationDatabase admin --quiet --eval "const s = rs.status(); print('set=' + s.set + ' myState=' + s.myState + ' member=' + s.members[0].name + ' ' + s.members[0].stateStr)"
```

Kết quả mong đợi: `set=rs0 myState=1 member=localhost:27017 PRIMARY`.

### 6.2. Tài khoản `jobutt_app_rw` — đăng nhập & ghi được

```bash
docker exec jobutt-mongo-rs0 mongosh "mongodb://jobutt_app_rw:AppPassword123@localhost:27017/jobutt_db?authSource=jobutt_db" --quiet --eval "printjson(db.runCommand({ connectionStatus: 1 }).authInfo)"
```

Kết quả mong đợi: `authenticatedUsers: [ { user: 'jobutt_app_rw', db: 'jobutt_db' } ]`, `authenticatedUserRoles: [ { role: 'readWrite', db: 'jobutt_db' } ]`.

### 6.3. Tài khoản `jobutt_report_ro` — không ghi được bảng gốc

```bash
docker exec jobutt-mongo-rs0 mongosh "mongodb://jobutt_report_ro:ReportPassword123@localhost:27017/jobutt_db?authSource=jobutt_db" --quiet --eval "printjson(db.runCommand({ connectionStatus: 1 }).authInfo); try { db.users.insertOne({ test: 1 }); print('UNEXPECTED: insert succeeded'); } catch (e) { print('EXPECTED ERROR: ' + e.message); }"
```

Kết quả mong đợi: đăng nhập thành công với role `readJobuttViewsOnly`, sau đó `EXPECTED ERROR: not authorized on jobutt_db to execute command { insert: "users", ... }`.

### 6.4. Xem danh sách user & role

```bash
docker exec jobutt-mongo-rs0 mongosh -u admin -p AdminPassword123 --authenticationDatabase admin --quiet --eval "const d = db.getSiblingDB('jobutt_db'); printjson(d.getUsers().users.map(u => ({ user: u.user, roles: u.roles }))); printjson(d.getRole('readJobuttViewsOnly', { showPrivileges: true }).privileges)"
```

## 7. Xử lý sự cố

| Hiện tượng | Nguyên nhân & cách xử lý |
| --- | --- |
| Container `unhealthy` mãi | Xem `logs`; thường do volume cũ khởi tạo sai → `down -v` rồi `up -d` |
| `bind: address already in use` / cổng 27017 bận | Có MongoDB khác đang chạy trên máy → dừng dịch vụ đó hoặc đổi cổng host (`"27018:27017"`, lưu ý khi đó member `localhost:27017` không khớp, phải thêm `directConnection=true`) |
| `Authentication failed` với `jobutt_app_rw` | Sai `authSource` (phải là `jobutt_db`) hoặc volume được tạo trước khi có `init-users.js` → `down -v` |
| `Transaction numbers are only allowed on a replica set member` | Kết nối thiếu `replicaSet=rs0` hoặc rs chưa initiate (container chưa `healthy`) |
