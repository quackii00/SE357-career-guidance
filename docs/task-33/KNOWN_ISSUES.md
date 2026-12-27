# Known Issues & Limitations — Task 33

1. **UI Integration (Task 31)**: Các component `CatalogEditor.tsx`, `Dashboard.tsx`, `FeedbackList.tsx` hiện vẫn đang dùng dữ liệu demo trong `service.ts` / `feedbackStorage.ts` theo đúng ranh giới phân công giữa Task 33 (API/RPC/Services) và Task 31 (UI Integration).
2. **Postman CLI / Newman**: Bộ Postman collection và environment template đã được chuẩn bị tại `docs/task-33/postman/`, chưa chạy qua Newman CLI trong phiên này (NOT RUN); các endpoint SQL/RPC tương ứng đã được kiểm chứng trực tiếp qua pgTAP trên PostgreSQL 17.
3. **Auth HTTP Suite (`npm run test:auth:isolated`)**: Chưa chạy lại riêng trong phiên này; tuy nhiên toàn bộ `admin-auth.test.sql` (14/14) đã chạy và PASS cùng bộ migration mới.
