## 📝 Mô tả thay đổi

<!-- Tóm tắt ngắn gọn PR này làm gì và vì sao. -->

- 

**Issue / Nhiệm vụ liên quan:** <!-- VD: Tuần 3 — $jsonSchema cho jobs -->

## 🔀 Loại thay đổi

- [ ] `feat` — Tính năng mới
- [ ] `fix` — Sửa lỗi
- [ ] `docs` — Tài liệu
- [ ] `chore` — Cấu hình / công cụ
- [ ] `test` — Kiểm thử

## 🎯 Nhánh

- [ ] Nhánh đích là **`dev`** (không PR trực tiếp vào `main`)
- [ ] Tên nhánh đúng quy ước `feature/<ten-tinh-nang>` hoặc `fix/<ten-loi>`
- [ ] Đã đồng bộ với `dev` mới nhất, không còn xung đột

## 🧪 Kiểm thử

- [ ] Đã chạy thử trên máy cục bộ với MongoDB Replica Set `rs0`
- [ ] Đã test API bằng Postman / Swagger
- [ ] Đã viết / cập nhật test Jest + Supertest (nếu có)
- [ ] Tất cả test hiện có đều pass

**Cách test:**

```text
<!-- Các bước để reviewer tái hiện, VD: npm run test, gọi POST /api/jobs ... -->
```

## 📸 Ảnh chụp minh chứng (nếu có)

<!-- Kéo thả ảnh vào đây. Ảnh dùng cho báo cáo / Phụ lục A–C lưu thêm vào docs/screenshots/ -->

## ✅ Checklist trước khi gửi review

- [ ] Commit theo chuẩn Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`)
- [ ] Không commit `.env`, `node_modules/`, `dist/`, file dump dữ liệu
- [ ] Đã cập nhật tài liệu liên quan (README / Swagger / docs) nếu cần
- [ ] Đã gán **Nhóm trưởng** làm Reviewer
