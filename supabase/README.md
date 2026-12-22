# Database

PostgreSQL 17 trên Supabase. [API Contract](API_CONTRACT.md) mô tả endpoint, payload, quyền truy cập và mã lỗi.

## Cấu trúc

```text
supabase/
├── migrations/          # Schema, RLS, RPC nền, validation và retention
├── seed.sql             # Dữ liệu minh họa local
├── scripts/
│   └── create-admin.mjs  # Cấp Admin qua Supabase Auth và bảng quyền
├── tests/               # PostgreSQL 17 dùng riêng và pgTAP
├── .env.example         # Cấu hình công cụ phía server
├── config.jsonc         # Cấu hình Supabase local
└── API_CONTRACT.md
```

## Cài đặt

Yêu cầu Node.js 24 và Docker Desktop đang chạy. Các lệnh dưới đây chạy từ thư mục `supabase/`.

```sh
npm ci
npx supabase --workdir .. start
```

Cấu hình local dùng project ID `se357-career-guidance`, PostgreSQL 17, API cổng 54321, database cổng 54322 và frontend cổng 5190. Đăng ký công khai bị tắt; tạo Admin bằng công cụ phía server.

## Dựng lại database local

```sh
npx supabase --workdir .. db reset
npx supabase --workdir .. migration list
```

`db reset` xóa và dựng lại database local, chạy migration theo thứ tự version rồi chạy `seed.sql`. Không dùng cờ `--remote` với lệnh reset.

Các migration đầu giữ nguyên nội dung và version của lịch sử database. Các thay đổi tiếp theo được thêm bằng migration mới, không sửa migration đã áp dụng.

```sh
npx supabase --workdir .. migration new <migration_name>
```

## Dữ liệu seed

`seed.sql` tạo 20 ngành, 3 trường, 20 chương trình, thông tin tuyển sinh và hai nhóm ánh xạ để thử chức năng. Mã bắt đầu bằng `DEMO`, tên có `[DEMO]`, nguồn là `example.org`. Đây là dữ liệu giả để kiểm thử, không phải thông tin tuyển sinh đã được xác minh. Học phí có cả giá trị và trường hợp `null` để kiểm tra bộ lọc.

Chạy lại seed không thêm bản ghi trùng và không tăng phiên bản nếu không có thay đổi. Seed không tạo tài khoản, mật khẩu, hồ sơ tư vấn hoặc phản hồi cá nhân. Các danh mục vùng, môn và sở thích được nạp bởi migration tham chiếu trước seed.

Không dùng `--include-seed` khi triển khai hosted trừ khi chủ động muốn nạp dữ liệu demo vào project thử nghiệm. Dữ liệu tư vấn thực tế phải có nguồn, ngày kiểm tra và ánh xạ đã được thẩm định.

## Cấp tài khoản Admin

1. Sao chép `.env.example` thành `.env.local`.
2. Điền URL và secret key phía server của đúng project, email Admin thử nghiệm và mật khẩu ít nhất 12 ký tự. Có thể dùng legacy service_role key trong biến `SUPABASE_SECRET_KEY` nếu project còn dùng loại khóa đó.
3. Chạy:

```sh
npm run admin:create
```

Script tạo user bằng Supabase Auth Admin API, xác nhận email thử nghiệm, cấp quyền trong `admin_account` và đọc lại để xác minh. Chỉ một Admin được hoạt động; client thông thường không thể tự cấp quyền. Không lưu mật khẩu vào bảng public, seed hoặc migration.

Để cấp quyền cho user Auth đã có, điền `SUPABASE_ADMIN_USER_ID` và email tương ứng; không cần mật khẩu mới. Nếu Auth user đã tạo nhưng bước cấp quyền thất bại, script trả user ID để tiếp tục bằng biến này, không tự xóa user hoặc tạo lại tài khoản.

`.env.local` và `node_modules/` bị Git bỏ qua. Khóa server chỉ dùng cho công cụ này; frontend dùng publishable key riêng.

## Kiểm thử database

```sh
npm test
```

Lệnh này dựng image PostgreSQL 17 có pg_cron/pgTAP, tạo container riêng không mở cổng mạng, chạy toàn bộ migration, seed hai lần và bộ kiểm thử quyền/toàn vẹn. Container được xóa sau khi chạy, kể cả khi test lỗi. Để dùng lại image đã build:

```sh
node tests/run-db.mjs --skip-build
```

Kiểm thử bao gồm anon/user/Admin, phiên không hợp lệ hoặc đã thu hồi, quyền ghi theo cột, khóa trùng/FK/URL/ngày, rollback phiên bản, đồng thời, chống trùng phản hồi, 500 ký tự Unicode và mốc 90 ngày.

Để kiểm tra cả script cấp Admin và HTTP Auth/Data API trên môi trường tự dựng, không cần stack Supabase CLI đang chạy:

```sh
npm run test:auth:isolated
```

Lệnh này chạy PostgreSQL 17, Supabase Auth và PostgREST với phiên bản image cố định trong network Docker riêng; cổng HTTP chỉ mở trên loopback tạm thời. Auth tự tạo schema thực; các migration và bộ pgTAP được chạy trước khi kiểm tra tạo Admin, đăng nhập, phân quyền và từ chối token của phiên đã thu hồi. Khóa và mật khẩu thử sinh trong bộ nhớ; container/network được dọn khi kết thúc.

Môi trường PostgreSQL độc lập dùng các giao diện Auth tối thiểu trong `tests/bootstrap.sql`; nó kiểm tra SQL/RLS, không thay thế kiểm thử Supabase Auth HTTP. Có thể chạy cùng bộ pgTAP trên stack Supabase local:

```sh
npx supabase --workdir .. test db supabase/tests/database.test.sql
```

Sau khi stack local đang chạy và đã cấp Admin, điền publishable key local vào `SUPABASE_PUBLISHABLE_KEY` trong `.env.local` để kiểm tra Auth/Data API thật:

```sh
npm run test:auth
```

Lệnh này chỉ chấp nhận URL loopback local; kiểm tra đăng ký bị tắt, đăng nhập Admin, quyền anon/user/Admin và token cũ sau đăng xuất. User và bản ghi thử được dọn sau kiểm thử; tài khoản Admin demo được giữ lại.

## Triển khai hosted

Đăng nhập CLI và chọn project bằng `--remote=<project-ref>`; không cần commit thông tin liên kết hoặc mật khẩu. Kiểm tra lịch sử và xem trước thay đổi trước khi áp dụng:

```sh
npx supabase --workdir .. migration list --remote=<project-ref>
npx supabase --workdir .. db push --remote=<project-ref> --dry-run
npx supabase --workdir .. db push --remote=<project-ref>
```

Không chạy lại migration cũ thủ công hoặc repair lịch sử để che lỗi lệch version. Khi cần lấy migration đã có ở hosted, dùng lịch sử tương ứng; giữ đúng version và nội dung SQL.

## Quyền truy cập và toàn vẹn

- RLS bật trên 12 bảng public. Công khai chỉ đọc danh mục hoạt động có liên kết cha hoạt động.
- Admin được xác định bằng `admin_account` và phiên Auth còn hợp lệ. User metadata không cấp quyền.
- Bảng gốc `feedback` và `admin_account` không cho client CRUD trực tiếp. Feedback chỉ gửi/đọc qua RPC được cấp quyền.
- Client chỉ ghi các cột danh mục cho phép; UUID, khóa ánh xạ và version không được sửa trực tiếp.
- `program` và `admission_info` chỉ đọc qua Data API. Việc ghi nhiều bảng phải đi qua RPC có kiểm quyền và giao dịch theo contract.
- Mọi thay đổi danh mục được khóa đồng thời và tăng `dataset_version` trong cùng giao dịch. Lỗi làm rollback cả dữ liệu lẫn version.
- Môn/sở thích/ngành/trường ngừng sử dụng vẫn giữ FK; dữ liệu con tương ứng bị loại khỏi truy vấn công khai.

## Phản hồi hết hạn

`list_feedback` luôn loại bản ghi tại hoặc quá 90 ngày. Góp ý chưa được xử lý riêng tư an toàn trả `null`; response không có mã phiên. Job `sre18-feedback-retention` chạy mỗi giờ để xóa chi tiết hết hạn bằng hàm private không cấp EXECUTE cho client.

Kiểm tra job và lịch sử chạy bằng tài khoản vận hành tin cậy:

```sql
select jobname, schedule, active
from cron.job
where jobname = 'sre18-feedback-retention';

select status, start_time, end_time
from cron.job_run_details
where jobid = (
  select jobid from cron.job where jobname = 'sre18-feedback-retention'
)
order by start_time desc
limit 10;
```

## Auth và phiên Admin

Hosted Auth và local cần tắt signup, đặt mật khẩu tối thiểu 12 ký tự, bật Require current password và refresh token rotation. Access token có thời hạn 3600 giây; giới hạn đăng nhập/đăng ký được cấu hình 30 request mỗi 5 phút theo IP. Giới hạn từ chối request bằng HTTP 429, không tự tạo khóa tài khoản vĩnh viễn. Cấu hình local nằm trong `config.jsonc`; cấu hình hosted được quản lý riêng, không đẩy URL redirect local sang hosted.

`get_admin_context()` chỉ cho phép phiên Auth hợp lệ của tài khoản Admin đang hoạt động. Response gồm `user_id`, `email`, `is_admin` và `server_time`; không trả token hoặc mã phiên. User/app metadata không cấp quyền.

Migration Auth thêm bảng private theo dõi các phiên Admin bị vô hiệu. Khi mật khẩu thay đổi hoặc tài khoản bị ngừng, trigger ghi nhận tất cả phiên hiện có trong cùng giao dịch. Helper `is_admin` kiểm tra danh sách này trên mọi policy/RPC quản trị. Refresh token cho cùng phiên không khôi phục quyền; phải đăng nhập lại. Khi Auth xóa phiên, bản ghi private tương ứng tự dọn qua FK. Bật lại tài khoản không hồi sinh các phiên đã bị vô hiệu.

Kiểm thử `npm run test:auth:isolated` bao gồm thiếu/sai mật khẩu hiện tại, mật khẩu quá ngắn, hai phiên từ cùng Admin, quyền của token cũ trước khi client gọi sign-out, refresh token của phiên cũ, đăng nhập bằng mật khẩu mới và giới hạn request. Bộ SQL `admin-auth.test.sql` kiểm tra thêm ngừng/bật lại Admin và quyền đọc bảng private.
