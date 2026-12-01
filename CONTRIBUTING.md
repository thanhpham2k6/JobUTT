# Hướng dẫn đóng góp — JobUTT

Tài liệu này quy định cách cả 5 thành viên Nhóm 1 làm việc chung trên kho mã nguồn. **Mọi thành viên bắt buộc đọc và tuân thủ.**

---

## 1. Mô hình nhánh (Branching Model)

```mermaid
gitGraph
    commit id: "init"
    branch dev
    checkout dev
    branch feature/docker-rs0
    commit id: "feat: rs0"
    checkout dev
    merge feature/docker-rs0
    branch fix/login-token
    commit id: "fix: token"
    checkout dev
    merge fix/login-token
    checkout main
    merge dev tag: "v0.1"
```

| Nhánh | Mục đích | Quy tắc |
| --- | --- | --- |
| `main` | Mã nguồn ổn định, dùng để nộp & demo | 🔒 **Được bảo vệ** — không push trực tiếp; chỉ Nhóm trưởng merge từ `dev` khi chốt mốc |
| `dev` | Nhánh tích hợp chung của nhóm | Chỉ nhận code qua **Pull Request** đã được review |
| `feature/<ten-tinh-nang>` | Phát triển tính năng mới | Tách từ `dev`, PR về `dev` |
| `fix/<ten-loi>` | Sửa lỗi | Tách từ `dev`, PR về `dev` |

### Quy ước đặt tên nhánh

- Chữ thường, **không dấu**, các từ nối bằng dấu gạch ngang `-`.
- Ví dụ hợp lệ:
  - `feature/docker-replica-set`
  - `feature/jsonschema-jobs`
  - `feature/api-crud-companies`
  - `feature/transaction-apply-job`
  - `feature/seed-500k`
  - `fix/duplicate-application`
  - `fix/facet-salary-filter`
- Ví dụ **không** hợp lệ: `Feature/API`, `thang-lam-index`, `fix lỗi`.

## 2. Quy ước Commit (Conventional Commits)

Cấu trúc:

```text
<type>(<scope>): <mô tả ngắn, thể mệnh lệnh>

[nội dung chi tiết — tùy chọn]
```

| Type | Khi nào dùng | Ví dụ |
| --- | --- | --- |
| `feat:` | Thêm tính năng mới | `feat(jobs): add faceted search with $facet` |
| `fix:` | Sửa lỗi | `fix(applications): prevent duplicate apply via partial unique index` |
| `docs:` | Thay đổi tài liệu | `docs: update collection diagram in README` |
| `chore:` | Cấu hình, công cụ, việc vặt không đổi logic | `chore(docker): add mongo rs0 healthcheck` |
| `test:` | Thêm / sửa kiểm thử | `test(auth): add supertest cases for RBAC` |

Gợi ý `scope`: `docker`, `db`, `migration`, `seed`, `auth`, `users`, `companies`, `jobs`, `resumes`, `applications`, `interviews`, `saved-jobs`, `frontend`, `docs`.

**Lưu ý:**

- Mỗi commit chỉ làm **một việc**; không gộp nhiều thay đổi không liên quan.
- Mô tả ngắn ≤ 72 ký tự, không kết thúc bằng dấu chấm.
- **Không** commit file `.env`, `node_modules/`, `dist/`, dữ liệu dump MongoDB.

## 3. Quy trình làm việc hằng ngày

```bash
# 1. Cập nhật dev mới nhất
git checkout dev
git pull origin dev

# 2. Tạo nhánh tính năng
git checkout -b feature/<ten-tinh-nang>

# 3. Code + commit theo Conventional Commits
git add .
git commit -m "feat(jobs): add create job endpoint"

# 4. Đồng bộ với dev trước khi mở PR (giải quyết xung đột tại máy mình)
git fetch origin
git rebase origin/dev        # hoặc: git merge origin/dev

# 5. Đẩy nhánh lên GitHub
git push -u origin feature/<ten-tinh-nang>
```

## 4. Quy trình Pull Request

1. Mở PR trên GitHub với **nhánh đích là `dev`** (không bao giờ PR thẳng vào `main`).
2. Điền đầy đủ mẫu PR (`.github/pull_request_template.md`): mô tả, cách test, ảnh minh chứng.
3. Gán **Nhóm trưởng (Phạm Văn Thanh)** làm Reviewer.
4. **Nhóm trưởng review** → yêu cầu sửa (nếu có) → **Approve** → mới được merge.
5. Ưu tiên **Squash and merge** để lịch sử `dev` gọn gàng.
6. Xóa nhánh tính năng sau khi merge.

### Tiêu chí để PR được duyệt

- [ ] Đúng nhánh đích `dev`, tên nhánh đúng quy ước.
- [ ] Code chạy được trên máy cục bộ với MongoDB `rs0`.
- [ ] Đã tự test (Postman / Jest) và ghi lại cách test.
- [ ] Không chứa thông tin nhạy cảm (`.env`, mật khẩu, token).
- [ ] Có ảnh chụp minh chứng nếu là tính năng phục vụ Phụ lục / báo cáo (lưu vào `docs/screenshots/`).

## 5. Bảo vệ nhánh trên GitHub (Nhóm trưởng cấu hình)

Tại **Settings → Branches → Add branch ruleset** cho `main` (và khuyến nghị cả `dev`):

- ✅ Require a pull request before merging
- ✅ Require approvals: **1** (Nhóm trưởng)
- ✅ Do not allow bypassing the above settings
- ✅ Block force pushes

## 6. Liên hệ

Mọi thắc mắc về quy trình liên hệ Nhóm trưởng **Phạm Văn Thanh**.
