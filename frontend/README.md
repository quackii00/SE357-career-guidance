# La Bàn — SE357 / SRE-18

Dùng Node.js 24 trong thư mục frontend. Chạy npm ci, npm run dev rồi mở URL Vite hiển thị. Chạy npm run build để kiểm tra TypeScript và đóng gói.

Hai tuyến #home và #admin dùng chung Layout. Tailwind chạy qua Vite. Font và biểu tượng được đóng gói cục bộ. Để trống .env.example khi dùng demo. Khi có dự án thử nghiệm, sao chép thành .env.local và điền URL cùng publishable key. Không đưa khóa quản trị vào frontend.

## Chạy demo tại máy

Từ thư mục frontend, sau khi cài gói bằng `npm ci`, chạy lệnh sau để dùng đúng cổng kiểm thử.

```sh
npm run dev -- --host 127.0.0.1 --port 5190 --strictPort
```

- [Tư vấn](http://127.0.0.1:5190/) dành cho học sinh, phụ huynh và giáo viên. Thử chọn Toán và Công nghệ, mở chi tiết ngành, lọc theo học phí rồi gửi đánh giá.
- [Quản trị](http://127.0.0.1:5190/#admin) dùng tài khoản mẫu `admin@example.test` và mật khẩu `LaBanDemo2026!` khi không cấu hình Supabase. Sau khi sửa danh mục, mở lại kết quả để kiểm tra cảnh báo thay đổi phiên bản.
- Dữ liệu minh họa chỉ tồn tại trong tab. Kết thúc tư vấn xóa lựa chọn và kết quả. Bản demo lưu đánh giá và góp ý riêng trong tab, không ghi mã phiên vào phản hồi. Bộ lọc che một số dạng thông tin liên hệ phổ biến, có thể bỏ sót thông tin nhận dạng. Chỉ dùng dữ liệu giả khi thử.

## Cấu trúc thư mục

```text
frontend/
├── .env.example
├── .gitignore
├── README.md
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
├── review/                 # Ảnh chụp giao diện từ kiểm thử Edge (bị gitignore)
├── src/
│   ├── App.tsx             # Điều phối tuyến và trạng thái chính
│   ├── main.tsx            # Điểm khởi chạy React
│   ├── components/         # Explore.tsx, Layout.tsx
│   ├── data/               # messages.json, schema.json
│   ├── pages/              # CatalogEditor.tsx, Dashboard.tsx, FeedbackList.tsx, Landing.tsx, PasswordForm.tsx
│   ├── services/           # feedbackStorage.ts, service.ts
│   └── styles/             # admin.css, dashboard.css, explore.css, feedback.css, guide.css, landing.css, password.css, style.css, workflow.css
└── tests/
    ├── check.mjs           # Kiểm thử E2E trên Microsoft Edge
    └── ranking.test.mjs    # Unit test cho xếp hạng, lọc, xác thực
```

## Đối chiếu chức năng

| Phạm vi                   | Mã                  | Thành phần                                                       |
| ------------------------- | ------------------- | ---------------------------------------------------------------- |
| Khung trang và điều hướng | Task 16             | src/components/Layout.tsx, src/styles/style.css                  |
| Tư vấn, hồ sơ, phản hồi   | UC-01 đến UC-09     | src/pages/Landing.tsx, src/App.tsx, src/services/service.ts      |
| Xác thực và mật khẩu      | UC-10, UC-11, UC-20 | src/App.tsx, src/pages/PasswordForm.tsx, src/services/service.ts |
| Danh mục và ánh xạ        | UC-12 đến UC-17     | src/pages/CatalogEditor.tsx, src/data/schema.json                |
| Phản hồi và thống kê      | UC-18, UC-19        | src/App.tsx, src/pages/Dashboard.tsx, src/styles/admin.css       |

## Kiểm thử

Chạy `npm test` (hoặc `node --test tests/ranking.test.mjs`) để kiểm tra xếp hạng và bộ lọc. Khi Vite đang chạy ở cổng 5190 trong chế độ mẫu, mở terminal thứ hai trong frontend rồi chạy `npm run test:e2e` (hoặc `node tests/check.mjs`). Bài kiểm thử dùng Microsoft Edge, tạo phiên riêng và lưu ảnh ở thư mục review.

## Phần chờ tích hợp

Task 27 và 31 cần xác nhận cách biểu diễn vai trò Admin, cấu trúc bảng, RPC, quyền RLS, thông báo lỗi và dữ liệu tuyển sinh. Cấu hình Supabase hiện chỉ kích hoạt Auth, giả định `app_metadata.role` bằng `admin`. Chỉ dùng tài khoản thử vì đổi mật khẩu sẽ tác động đến tài khoản thật. Các thao tác dữ liệu vẫn dùng dữ liệu mẫu. Cần kiểm tra giới hạn đăng nhập, thời hạn phiên và chính sách lưu phản hồi phía máy chủ trước khi triển khai.
