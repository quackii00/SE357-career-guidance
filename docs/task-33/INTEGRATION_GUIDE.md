# Integration Guide for Task 31 (Frontend UI)

Task 33 đã hoàn thành tầng Database RPC và TypeScript API services. Task 31 cần kết nối các trang UI hiện có (`CatalogEditor.tsx`, `Dashboard.tsx`, `FeedbackList.tsx`, `App.tsx`) vào các service sau:

## 1. Services cần import

- `frontend/src/services/adminCatalogApi.ts`
- `frontend/src/services/adminDashboardApi.ts`
- `frontend/src/services/supabaseErrors.ts`

## 2. CRUD Danh mục & Ánh xạ (`CatalogEditor.tsx`)

- **Đọc danh sách có phân trang**: `listMajors`, `listUniversities`, `listSubjects`, `listInterests`, `listMajorSubjects`, `listMajorInterests`, `listPrograms`, `listAdmissionsByProgram`, `listRegions`.
  - Trả về `{ items, total }`. Dùng `total` cho phân trang, không suy tổng từ `items.length`.
- **Tạo / Cập nhật / Ngừng sử dụng**:
  - `createMajor`, `updateMajor(id, { is_active: false })`, v.v.
  - `updateMajorSubject(majorId, subjectId, patch)` và `updateMajorInterest(majorId, interestId, patch)` tự động lọc đủ cả hai khóa ghép.
  - Kết quả trả về `{ data, datasetVersion, versionRefreshError }`. Nếu `versionRefreshError` có giá trị, dữ liệu đã lưu thành công nhưng cần thông báo refresh version thất bại.
- **Chương trình & Tuyển sinh**:
  - Gọi `saveProgram(programInput, admissionsInput)` thay cho ghi trực tiếp `program`/`admission_info`.
  - Truyền `admissionsInput = []` khi chỉ sửa thông tin `program` để giữ nguyên các dòng tuyển sinh hiện có.

## 3. Phản hồi (`FeedbackList.tsx`)

- Dùng `toHoChiMinhStartOfDay(fromDate)` và `toHoChiMinhNextDayStart(toDate)` để chuyển ngày UI sang `[p_from, p_to)`.
- Gọi `listFeedback({ from, to, isHelpful, limit, offset })`.
- Truyền `isHelpful: false` khi lọc "Chưa hữu ích", `true` khi lọc "Hữu ích", `null` khi chọn "Mọi đánh giá".

## 4. Dashboard (`Dashboard.tsx`)

- Gọi `getDashboard({ from, to })`.
- `catalog.coverage_percent` và `feedback.helpful_percent` có thể là `null` khi mẫu số bằng 0 — hiển thị `"—"` hoặc trạng thái chưa có dữ liệu, không hiển thị `0%` sai nghĩa.

## 5. Xử lý lỗi

- Mọi hàm đều throw `AdminApiError` với `err.code` và `err.userMessage` đã chuẩn hóa theo `messages.json`.
- Nếu `err.code === "SESSION_EXPIRED"` hoặc `"FORBIDDEN"`, chuyển về trạng thái yêu cầu đăng nhập lại.
