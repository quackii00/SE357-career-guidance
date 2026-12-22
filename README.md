# La Bàn — SE357 / SRE-18

Hệ thống tư vấn chọn ngành Đại học cho học sinh THPT — Đồ án môn Kỹ thuật phân tích yêu cầu (SE357).

## Cấu trúc thư mục

```text
SE357-career-guidance/
├── README.md
├── supabase/
│   ├── migrations/                    # Schema, quyền và ràng buộc PostgreSQL
│   ├── seed.sql                       # Dữ liệu minh họa local
│   ├── scripts/                       # Công cụ cấp Admin qua Auth
│   ├── tests/                         # Kiểm thử database độc lập
│   └── README.md                      # Cấu hình, dựng lại và kiểm thử DB
└── frontend/
    ├── .env.example
    ├── .gitignore
    ├── README.md
    ├── index.html
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── review/                         # Ảnh chụp giao diện từ kiểm thử Edge (gitignore)
    ├── src/
    │   ├── App.tsx                     # Điều phối tuyến và trạng thái chính
    │   ├── main.tsx                    # Điểm khởi chạy React
    │   ├── components/
    │   │   ├── Explore.tsx             # Thử nhanh 3 hồ sơ mẫu trên trang chủ
    │   │   └── Layout.tsx              # Khung header, điều hướng và footer dùng chung
    │   ├── data/
    │   │   ├── messages.json           # Danh sách thông báo MSG-01 đến MSG-15
    │   │   └── schema.json             # Cấu hình bảng và trường dữ liệu danh mục
    │   ├── pages/
    │   │   ├── CatalogEditor.tsx       # Quản trị danh mục (UC-12 đến UC-17)
    │   │   ├── Dashboard.tsx           # Tổng quan quản trị & tỷ lệ phản hồi (UC-19)
    │   │   ├── FeedbackList.tsx        # Danh sách phản hồi chỉ đọc (UC-18)
    │   │   ├── Landing.tsx             # Trang chủ tư vấn (#home)
    │   │   └── PasswordForm.tsx        # Đổi mật khẩu quản trị (UC-20)
    │   ├── services/
    │   │   ├── feedbackStorage.ts      # Che thông tin nhạy cảm & lưu phản hồi mẫu
    │   │   └── service.ts              # Thuật toán xếp hạng, lọc và xác thực demo/Supabase
    │   └── styles/
    │       ├── admin.css
    │       ├── dashboard.css
    │       ├── explore.css
    │       ├── feedback.css
    │       ├── guide.css
    │       ├── landing.css
    │       ├── password.css
    │       ├── style.css
    │       └── workflow.css
    └── tests/
        ├── check.mjs                   # Kiểm thử giao diện & luồng E2E trên Microsoft Edge
        └── ranking.test.mjs            # Unit test xếp hạng, lọc chương trình và xác thực
```

## Chạy và kiểm thử

Từ thư mục `frontend/` (Node.js 24):

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5190 --strictPort
```

- Kiểm tra TypeScript và đóng gói: `npm run build`
- Chạy unit test: `npm test`
- Chạy kiểm thử E2E trên Microsoft Edge (khi Vite đang chạy cổng `5190`): `npm run test:e2e`

Chi tiết đối chiếu chức năng và cấu hình Supabase xem tại [frontend/README.md](frontend/README.md).

Đặc tả endpoint, request/response, quyền truy cập và mã lỗi xem tại [API Contract](supabase/API_CONTRACT.md).

Hướng dẫn dựng lại database, seed, cấp Admin và kiểm thử xem tại [supabase/README.md](supabase/README.md).
