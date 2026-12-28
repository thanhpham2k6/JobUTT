# Báo cáo Nghiệm thu Finalization v6 — JobUTT (Sau PR #17)

- **Ngày lập:** 28/12/2026
- **Nhánh làm việc:** `fix/p1-p2-data-integrity-and-final-audit` (PR #17 → `dev`, chưa merge, chưa chạm `main` và chưa chạm Cloud Atlas)
- **Trạng thái hiện tại:** Đóng băng tính năng, đã hoàn thiện toàn bộ lỗi kỹ thuật/hồ sơ còn sót sau kiểm định Codex PR #17; **dừng trước xuất PDF thủ công và commit bổ sung lên PR #17**.

---

## 1. Phiên bản Git & Trạng thái Working Tree ban đầu

| Thành phần | Giá trị ghi nhận |
|---|---|
| `HEAD` trước Finalization (mốc Codex kiểm định) | `37041b7cf2102c5cc56e537fbfdf6366a63d12dc` |
| `HEAD^{tree}` | `54979efb78efde43fbf6a77d91d3930ac5667100` |
| `origin/dev` | `9a0c2681fd597f302d71fbc9b9e138b6c6402c8d` |
| `origin/main` | `7dc8e121ae80f959c740ba3568855fdcb5936281` |
| Tệp local bảo toàn nguyên trạng | ` D docs/reports/JobUTT_BaoCao_TienDo_Tuan1_4_Nhom1.docx` (giữ nguyên trạng thái deleted theo Mục II, không tự khôi phục/stage) |
| Bản sao lưu Office trước chỉnh sửa (ngoài Git) | `backups/office-pre-finalization/` (`.docx`, `.pdf`, `.pptx`) |

---

## 2. Danh sách 6 vấn đề còn tồn tại sau kiểm định PR #17 của Codex

1. **YC-21 (OpenAPI & Smoke 8 tuyến):** `GET /jobs/{id}`, `GET /companies/{id}` và 7 operation có tham số `{id}`/`validate` khác thiếu phản hồi `400 BadRequest` trong `backend/docs/openapi.yaml`; ca #16 Playwright smoke trước đó chỉ duyệt 4 URL bằng vai trò `ADMIN`.
2. **YC-22 (Hồ sơ chưa đồng bộ):** DOCX/PDF còn sót số liệu cũ ở trang 2 (`41/41`, `14+1`), trang 4–6 (`27 paths`, `7 Suite`), trang 15 (`03 migration`), trang 23–25 (`14 mocked`, `c933193`), trang 29 (`27/38`), trang 34 (Phụ lục C ghi `jobs (5)` thiếu `idx_jobs_skills_norm_status_created`); Slide 4, 7, 11 (`14 Perf + 9 UQ/PUQ = 24`), 13, 17 còn số liệu cũ; `JobUTT_KichBan_Demo_BaoVe.md` dòng 33 trỏ về `regression-explain.json` cũ; `JobUTT_KhacPhuc_P1_P2_Va_NghiemThu.md` tự chấm tuyệt đối ở 3 điểm.
3. **YC-18 (Bằng chứng Linux bản địa cho `.sh`):** Đã kiểm chứng trên Windows PowerShell & Git Bash (500K, 0 lộ mật khẩu), chưa có bước chạy tự động trên Linux bản địa trong CI (và chưa chạy trên macOS bản địa).
4. **YC-23 (Quét lịch sử Git):** Cần quét chỉ đọc toàn bộ lịch sử commit `git log --all --name-only` xác nhận 0 tệp bí mật từng tồn tại.
5. **YC-05 (Quy tắc CV mặc định):** Hai `POST /api/resumes` (`is_default: true`) đồng thời trả `201/201` (chuyển mặc định trong transaction, chỉ còn đúng 1 mặc định cuối cùng) thay vì 409 — cần chốt minh bạch và tách bạch giữa `E11000` tầng DB vs `201/201` tầng API.
6. **YC-06 (Q4 & Q5 giảm thời gian < 90%):** Q4 (`-81.64%` median 3 lượt / `-75.77%` lượt đơn Codex) và Q5 (`-72.36%` / `-65.58%`) đều giảm **92.00% số docs đọc**, nhưng thời gian giảm dưới 90% do đặc thù `InMemSort` sau Text Index và `$facet` 6 nhánh trên RAM.

---

## 3. Những thay đổi đã thực hiện (Đóng băng tính năng — Không tạo Migration v7)

- **YC-21 (OpenAPI + Contract Test + 8-Route Smoke):**
  - Bổ sung `$ref: '#/components/responses/BadRequest'` (`400`) cho đủ **9/9** operation `{id}`/`validate` còn thiếu trong `backend/docs/openapi.yaml` (`GET /users/{id}`, `GET /companies/{id}`, `GET /jobs/{id}`, `DELETE /jobs/{id}`, `GET /resumes/{id}`, `DELETE /resumes/{id}`, `GET /saved-jobs`, `DELETE /saved-jobs/{jobId}`, `GET /applications/{id}` → **0** route tham số thiếu `400`).
  - Mở rộng `backend/tests/openapi-contract.test.ts`: tự động quét mọi route `{...}` phải có `400` trong `openapi.yaml` và gọi thực `GET /api/jobs/invalid`, `GET /api/companies/invalid` (không cần đăng nhập) khẳng định `400 VALIDATION_ERROR`.
  - Mở rộng ca #16 trong `frontend/e2e/recruitment.spec.ts`: duyệt đủ **8 tuyến đại diện cả 5 phân khu đúng vai trò** (`/`, `/jobs/job1`, `/login`, `/register`, `/candidate/resumes`, `/hr/jobs`, `/analytics`, `/admin`) với assertion `0` `console.error`, `0` `pageerror`, `0` HTTP `>= 400`.
- **YC-18 (Ubuntu Linux Native CI):**
  - Thêm bước `Verify backup-mongo.sh & restore-mongo.sh on native Ubuntu Linux` vào `.github/workflows/checks.yml` (container tạm `mongo:7.0` `rs0`, mật khẩu giả `FAKE_CI_SECRET_999`, kiểm tra `backup exit 0`, thiếu `.sha256` `exit 1`, sai `.sha256` `exit 1`, restore hợp lệ `exit 0`, 0 rò rỉ bí mật trong log).
- **YC-23 (Rà soát bảo mật lịch sử Git):**
  - Chạy `git log --all --name-only` lọc toàn bộ tệp `.env`, `.dat`, `.pem`, `.key`, `.archive.gz`, `.p12`, `.pfx` (trừ `.env.example`): **0 tệp nhạy cảm** từng lọt vào lịch sử Git.
- **YC-22 (Đồng bộ 100% Hồ sơ Bảo vệ):**
  - Cập nhật `docs/reports/JobUTT_BaoCao_TongKet_Nhom1.docx` (17 điểm + TOC `P[50]`, bảo toàn nguyên lề Section 1 `20/20/20/20 mm` và Section 2 `L=35/R=20/T=20/B=20 mm`, quét lại **0** chuỗi cũ còn sót).
  - Cập nhật `docs/reports/JobUTT_Slide_BaoVe_Nhom1.pptx` (8 điểm trên các slide 4, 7, 11, 13, 17 — sửa `15 Perf/Query + 9 UQ/PUQ = 24`, quét lại **0** chuỗi cũ còn sót trên cả 18 slide).
  - Cập nhật `docs/reports/JobUTT_KichBan_Demo_BaoVe.md` (dòng 33 trỏ đúng `docs/benchmarks/v6-explain-191k-20261228.json` mục `medianSummary`) và `docs/reports/JobUTT_KhacPhuc_P1_P2_Va_NghiemThu.md` (hiệu chỉnh 3 nhận định tuyệt đối & trạng thái PR #17).

---

## 4. Danh sách tệp chỉnh sửa trong đợt Finalization

1. `backend/docs/openapi.yaml`
2. `backend/tests/openapi-contract.test.ts`
3. `frontend/e2e/recruitment.spec.ts`
4. `.github/workflows/checks.yml`
5. `docs/reports/JobUTT_BaoCao_TongKet_Nhom1.docx`
6. `docs/reports/JobUTT_Slide_BaoVe_Nhom1.pptx`
7. `docs/reports/JobUTT_KichBan_Demo_BaoVe.md`
8. `docs/reports/JobUTT_KhacPhuc_P1_P2_Va_NghiemThu.md`
9. `docs/reports/JobUTT_NghiemThu_Final_V6.md` *(tệp này)*

---

## 5. Kết quả Trước & Sau đợt Finalization

| Hạng mục | Trước Finalization (`37041b7`) | Sau Finalization (28/12/2026) |
|---|---|---|
| OpenAPI `{id}` thiếu `400` | 9 operation thiếu `400` (`GET /jobs/{id}`, `GET /companies/{id}`, …) | **0** operation `{id}`/`validate` thiếu `400`; có regression test tự động |
| Playwright Smoke | 4 URL bằng vai trò `ADMIN` | **8/8 tuyến đại diện cả 5 phân khu** theo đúng vai trò, `0` lỗi console/pageerror/HTTP `>= 400` |
| Kiểm chứng `.sh` trên Linux bản địa | Chưa có bước chạy trên Ubuntu native | Đã tích hợp vào `.github/workflows/checks.yml` (sẽ chạy ngay khi push lên PR #17) |
| Quét lịch sử tệp bí mật Git | Mới soát snapshot `37041b7` | Đã quét toàn bộ `git log --all --name-only`: **0** tệp nhạy cảm |
| Sai lệch số liệu trong DOCX & PPTX | Còn chuỗi cũ ở 7 vùng DOCX & 5 slide PPTX (`14+9=24`, `jobs (5)`) | **0** chuỗi cũ còn sót trên cả DOCX & 18 slide PPTX; đủ 24 index trong Phụ lục C |

---

## 6. Bằng chứng kiểm thử thực tế (28/12/2026)

| Bộ kiểm thử | Lệnh chạy | Kết quả thực đo |
|---|---|---|
| Build & Typecheck (4 cấu hình) | `backend build`, `frontend build`, `tsc tests`, `tsc e2e` | **Exit 0** (Vite bundle `419.99 kB`) |
| Playwright Mocked E2E | `$env:PLAYWRIGHT_CHANNEL='chrome'; npm --prefix frontend run test:e2e` | **16/16 PASS** (`14.5s`, gồm smoke 8 tuyến 5 phân khu `1.2s`) |
| Newman Postman Suite | `npm --prefix backend run test:postman` | **57/57 requests · 114/114 assertions · 0 lỗi** (`6.2s`) |
| Isolated Fullstack **191K** | `$env:PLAYWRIGHT_CHANNEL='chrome'; npm --prefix backend run test:fullstack` | **Exit 0** (`1m51s`): **8/8 Jest · 47/47 Tests PASS** (gồm test `GET /api/jobs/invalid` & `/companies/invalid` → `400`), 8/8 Stress PASS, `db:verify` `baselineMatches: true`, Playwright isolated **1/1 PASS** (`7.1s`) |
| Kiểm định chỉ đọc DB gốc `jobutt_db` | `npm --prefix backend run db:verify -- --baseline=../backups/rehearsal_20261228_v6.json` | **PASS**: `191.001` docs, `24` custom indexes, `4` views, `issues: {}`, `usesIxscan: true`, `baselineMatches: true` |
| Container Docker đang chạy | `docker ps -a` | Chỉ còn duy nhất `jobutt-mongo-rs0` (`Up 6 days (healthy)`) |

*(Kết quả 500K `test:isolated -- --500k`, 100× P1-A/P1-B & 160 cặp đua Codex, migration `up→down→up` và benchmark 3 lượt median 191K/500K giữ nguyên hiệu lực vì logic nghiệp vụ/DB đã đóng băng hoàn toàn ở mốc `37041b7`.)*

---

## 7. Kết quả kiểm tra dữ liệu & Phân loại 24 Custom Indexes

CSDL gốc `jobutt_db` (`jobutt-mongo-rs0`, MongoDB 7.0 `rs0`, v6) có đúng **191.001 bản ghi nghiệp vụ**, **6 migrations (`v1–v6`)**, **4 Read-only Views** và **24 Custom Indexes** (ngoài 7 `_id` mặc định):
- **Theo collection (`1+1+3+6+4+1+8 = 24`):** `companies (1)`, `users (1)`, `resumes (3)`, `jobs (6)`, `applications (4)`, `saved_jobs (1)`, `interviews (8)`.
- **Theo nhóm (`9 UQ/PUQ + 15 Perf/Query = 24`, không đếm trùng):**
  - **9 Unique / Partial Unique:** `uq_users_email`, `uq_companies_tax_code`, `uq_applications_candidate_job`, `uq_saved_jobs_candidate_job`, `puq_resumes_candidate_default`, `puq_interviews_interviewer_slot`, `puq_interviews_candidate_slot`, `puq_interviews_interviewer_minutes`, `puq_interviews_candidate_minutes`.
  - **15 Perf / Query:** `idx_jobs_status_snapshot_city_mode_created`, `idx_jobs_status_location_city_mode_created`, `idx_jobs_company_status_created`, `idx_jobs_skills_status_created`, `idx_jobs_skills_norm_status_created` *(v6)*, `idx_jobs_text_search`, `idx_resumes_candidate_default`, `idx_resumes_skills_created`, `idx_applications_company_status_created`, `idx_applications_candidate_created`, `idx_applications_job_status`, `idx_interviews_application_status`, `idx_interviews_company_status_date`, `idx_interviews_candidate_date`, `idx_interviews_job_company_status`.

---

## 8. Kết quả Benchmark (191K & 500K — 3 lượt Median v6)

| Truy vấn | 191K Docs (Giảm) | 191K Wall Median (Giảm) | 500K Docs (Giảm) | 500K Wall Median (Giảm) | Ghi chú |
|---|---|---|---|---|---|
| **Q1** (ESR Jobs) | `40K → 20` (**-99.95%**) | `27.62 → 2.31 ms` (**-91.64%**) | `104.7K → 20` (**-99.98%**) | `65.75 → 2.61 ms` (**-96.03%**) | Bỏ hoàn toàn `SORT` |
| **Q2** (ESR Apps) | `60K → 3` (**-100%**) | `41.03 → 1.96 ms` (**-95.22%**) | `157.1K → 5` (**-100%**) | `150.42 → 2.44 ms` (**-98.38%**) | Bỏ hoàn toàn `SORT` |
| **Q3a** (Multikey Jobs) | `40K → 20` (**-99.95%**) | `33.67 → 2.06 ms` (**-93.88%**) | `104.7K → 20` (**-99.98%**) | `82.74 → 2.59 ms` (**-96.87%**) | Bỏ hoàn toàn `SORT` |
| **Q3b** (Multikey Resumes) | `30K → 20` (**-99.93%**) | `19.58 → 1.99 ms` (**-89.84%**) | `78.5K → 20` (**-99.97%**) | `54.61 → 2.22 ms` (**-95.93%**) | Bỏ hoàn toàn `SORT` |
| **Q4** (Text + Sort) | `40K → 3.2K` (**-92.00%**) | `43.26 → 8.33 ms` (**-80.74%**) | `104.7K → 8.4K` (**-92.00%**) | `115.88 → 21.28 ms` (**-81.64%**) | Giảm 92% docs; `InMemSort` bắt buộc sau Text Index |
| **Q5** (Text + `$facet`) | `40K → 3.2K` (**-92.00%**) | `37.52 → 11.59 ms` (**-69.11%**) | `104.7K → 8.4K` (**-92.00%**) | `100.62 → 27.81 ms` (**-72.36%**) | Giảm 92% docs; 6 nhánh `$facet` tính trên RAM |

---

## 9. Danh sách trang Word/PDF và Slide đã sửa

- **DOCX (`JobUTT_BaoCao_TongKet_Nhom1.docx`, giữ nguyên chuẩn lề 20/20/20/20 mm & L=35/R=20/T=20/B=20 mm):**
  - Trang 2 (`T[3]` KPI): `47/47 Jest PASS`, `16+1 Playwright · 57 Newman`.
  - Trang 4–6 (`P[50]`, `P[71]` TOC/Danh mục): `28 paths`, `8 Suite`, `24 chỉ mục`.
  - Trang 15 (`P[131]–P[134]`, `P[139]`): `06 migration (v1–v6)` mô tả đầy đủ từng bản `v1→v6` (`00:00 UTC` + `+07:00`, `$expr`, `skills_normalized`, khóa ghi chung `$inc: { __v: 1 }`), `28 paths`.
  - Trang 23–25 (`P[186]`, `P[188]`, `T[17]`): `8 Suite / 47/47 PASS`, `16 mocked (8 tuyến 5 phân khu) + 1 fullstack + 57/114 Newman`, Coverage v6.
  - Trang 29 & 34 (`T[24]`, `P[239]`, `T[31]`, `T[32]`): `28/39`, nhãn mốc lịch sử v5 vs v6, sửa `jobs (6)` bổ sung `idx_jobs_skills_norm_status_created` (đủ **24** index).
- **PPTX (`JobUTT_Slide_BaoVe_Nhom1.pptx`, 18 slides):** Slide 4, 7, 11 (`15 Perf/Query + 9 UQ/PUQ = 24`), 13, 17 — quét lại **0** sai lệch.

---

## 10. Bảng đánh giá đầy đủ YC-01 → YC-24 (Trung thực theo bằng chứng)

| YC | Trạng thái PR #17 (Codex) | Trạng thái Finalization | Căn cứ / Giới hạn còn lại |
|---|---|---|---|
| **YC-01** | ĐẠT | **ĐẠT** | 5×201 / 95×409, `status=OPEN` có assert (lưu ý thống nhất với đề cương Mục 3.3). |
| **YC-02** | ĐẠT | **ĐẠT** | 1×200 `CLOSED`, 19×409 rollback, 0 HTTP 500. |
| **YC-03** | ĐẠT | **ĐẠT** | Chống trùng/chồng ca, sát giờ OK, đổi lỗi giữ lịch cũ, `$expr` v6. |
| **YC-04** | ĐẠT | **ĐẠT** | 160 cặp đua Codex + 200 vòng Harness: **0 lịch mồ côi**, 425 WriteConflict retry, giữ `DRAFT`. |
| **YC-05** | ĐẠT MỘT PHẦN | **ĐẠT MỘT PHẦN** | 9/9 Unique/PUQ chặn `E11000` ở DB; 2 `POST` CV mặc định đồng thời vẫn trả `201/201` theo chủ đích UX (luôn còn đúng 1 mặc định). |
| **YC-06** | ĐẠT MỘT PHẦN | **ĐẠT MỘT PHẦN** | Q1–Q3b giảm >95% thời gian (500K); Q4 (`-81.64%`) & Q5 (`-72.36%`) giảm 92% docs nhưng thời gian <90% do giới hạn kiến trúc MongoDB Text Index + `$facet`. |
| **YC-07** | ĐẠT | **ĐẠT** | 7 collection chuẩn, 191K & 500K seed sạch, chặn nạp chồng & reset sai DB. |
| **YC-08** | ĐẠT | **ĐẠT** | 7/7 `$jsonSchema` strict + `$expr` v6 chặn `code 121` cả insert/update. |
| **YC-09** | ĐẠT | **ĐẠT** | Docker MongoDB 7.0 `rs0` PRIMARY, `v1–v6` `up→down→up` PASS. |
| **YC-10** | ĐẠT | **ĐẠT** | Snapshot bất biến CV/Tin + `BEFORE_EDIT`, kiểm chứng Jest & Playwright isolated. |
| **YC-11** | ĐẠT | **ĐẠT** | Vòng đời 6 trạng thái, `FAIL → REJECTED`, khóa trạng thái cuối. |
| **YC-12** | ĐẠT | **ĐẠT** | RBAC Lớp 1 JWT/3 vai trò/LOCKED/cô lập công ty 403. |
| **YC-13** | ĐẠT | **ĐẠT** | RBAC Lớp 2 `jobutt_app_rw` & `jobutt_report_ro` (4 views OK, 7 bảng gốc chặn). |
| **YC-14** | ĐẠT | **ĐẠT** | Xác nhận email 1 lần + Playwright `503` giữ phiên, `403`/`401` đăng xuất. |
| **YC-15** | ĐẠT | **ĐẠT** | `skills_normalized` 1 truy vấn `aggregate` `IXSCAN`, 16 kỹ năng đồng hạng ổn định. |
| **YC-16** | ĐẠT | **ĐẠT** | 4 Read-only Views qua `jobutt_report_ro`, phân trang trước `$lookup`. |
| **YC-17** | ĐẠT | **ĐẠT** | Hooks chuẩn hóa Đ→d, `skills_normalized`, đồng bộ `company_snapshot` có `.session()`. |
| **YC-18** | ĐẠT MỘT PHẦN | **ĐẠT MỘT PHẦN** | PowerShell & Git Bash đã phục hồi 500K (0 lộ bí mật); đã thêm job Ubuntu Linux native vào CI (chờ chạy khi push); chưa kiểm chứng trên macOS bản địa. |
| **YC-19** | ĐẠT | **ĐẠT** | `db:verify` phát hiện đủ lịch mồ côi, số học, sai chiều index; `jobutt_db` gốc PASS (`baselineMatches: true`). |
| **YC-20** | ĐẠT | **ĐẠT** | Build, 4 typecheck, 16+1 Playwright, 47 Jest, 57 Newman, 8/8 Stress đều PASS. |
| **YC-21** | ĐẠT MỘT PHẦN | **ĐẠT** | Đã bổ sung `400` cho đủ 9/9 route `{id}`/`validate` (0 route thiếu), test thực `GET /jobs/invalid` & `/companies/invalid`, smoke đủ 8 tuyến 5 phân khu, Newman 57/57 (114 assertions). |
| **YC-22** | ĐẠT MỘT PHẦN | **ĐẠT MỘT PHẦN** | Đã xóa sạch 100% sai lệch số liệu trên DOCX, PPTX, Markdown; còn 2 việc ngoài mã nguồn: xuất lại `.pdf` từ Word (`Ctrl+A` → `F9` → `Save As PDF`) và nhóm tự bấm giờ tổng duyệt 10–12 phút. |
| **YC-23** | ĐẠT MỘT PHẦN | **ĐẠT** | Đã quét toàn bộ lịch sử `git log --all --name-only` (0 tệp nhạy cảm) + soát mẫu bí mật; giữ nguyên trạng thái deleted của báo cáo tiến độ tuần 1–4. |
| **YC-24** | ĐẠT | **ĐẠT** | PR #17 sạch, CI cấu hình đầy đủ (gồm Ubuntu backup `.sh`), không chạm `main`/Cloud. |

---

## 11. Các quyết định nghiệp vụ đã đóng băng (Để trình bày hội đồng)

1. **Tin chạm `max_applications`:** Giữ `jobs.status = OPEN` (chỉ tự đóng `CLOSED` khi đủ `hiring_quota`) nhưng tự động loại khỏi tìm kiếm đang nhận đơn và chặn nộp thêm (`409`).
2. **CV mặc định (`is_default: true`):** Tầng DB có Partial Unique Index `puq_resumes_candidate_default` chặn `E11000`; tầng API chủ đích chuyển đổi mượt sang CV mặc định mới trong transaction (`201/201`, kết quả cuối luôn ≤ 1 mặc định).
3. **Ngưỡng hiệu năng >90%:** Đạt >95% thời gian cho Q1–Q3b và 92% docs đọc cho Q4–Q5 (thời gian Q4/Q5 giảm 72–82% do đặc thù `InMemSort` sau Text Index và `$facet` 6 nhánh).

---

## 12. Giới hạn còn tồn tại (Ghi nhận minh bạch)

- `docs/reports/JobUTT_BaoCao_TongKet_Nhom1.pdf` cần người dùng mở `.docx` trong Word nhấn `Ctrl+A` → `F9` → `Save As PDF` trước khi commit.
- Bước kiểm chứng `.sh` trên Ubuntu Linux bản địa sẽ có log chạy thực ngay sau khi đẩy commit lên PR #17 (macOS bản địa và SMTP thật vẫn ngoài phạm vi môi trường hiện có).
- Bản Cloud Atlas M0 hiện vẫn đang ở mốc phát hành v5 (`main @ 7dc8e12`) và chưa nâng cấp v6 theo đúng ràng buộc đóng băng Cloud ở lượt này.

---

## 13. Hướng dẫn tái kiểm định độc lập cho Codex

```powershell
npm --prefix backend run build
npm --prefix frontend run build
.\backend\node_modules\.bin\tsc.cmd -p backend\tsconfig.tests.json --noEmit
.\frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.e2e.json --noEmit
$env:PLAYWRIGHT_CHANNEL='chrome'; npm --prefix frontend run test:e2e
npm --prefix backend run test:postman
$env:PLAYWRIGHT_CHANNEL='chrome'; npm --prefix backend run test:fullstack
npm --prefix backend run db:verify -- --baseline=../backups/rehearsal_20261228_v6.json
```

---

## 14. Kết luận mức độ sẵn sàng bảo vệ

**ĐỦ ĐIỀU KIỆN BẢO VỆ** với **20/24 YC ĐẠT** và **4/24 YC ĐẠT MỘT PHẦN** (chỉ do các yếu tố khách quan/quyết định nghiệp vụ đã giải trình minh bạch: `YC-05` UX chuyển mặc định `201/201`, `YC-06` giới hạn kiến trúc Text+`$facet`, `YC-18` chờ chạy CI Ubuntu/chưa có máy macOS thật, `YC-22` cần 10 giây xuất lại PDF từ Word & tổng duyệt lời thoại 10–12 phút).
