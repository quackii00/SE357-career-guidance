# API Contract

Phiên bản: **0.1.0**.

Đặc tả giao tiếp với Supabase Auth, Data API và PostgreSQL RPC cho tư vấn chọn ngành và quản trị dữ liệu.

## 1. Kết nối, kiểu dữ liệu và phản hồi HTTP

```text
SUPABASE_URL = <URL từ biến môi trường>
Data API     = {SUPABASE_URL}/rest/v1
RPC          = {SUPABASE_URL}/rest/v1/rpc/{function_name}
Auth         = {SUPABASE_URL}/auth/v1
```

Cấu hình client qua `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY`. Client chỉ dùng publishable key; secret/service_role và mật khẩu cấp sẵn chỉ được sử dụng phía server.

| Tình huống | Header |
| --- | --- |
| Công khai, chưa đăng nhập | `apikey: <publishable-key>`; không tự đặt publishable key vào Bearer |
| Đã đăng nhập | Thêm `Authorization: Bearer <user-access-token>`; SDK tự quản lý token |
| Body JSON | `Content-Type: application/json` |
| Muốn nhận hàng sau INSERT/PATCH | `Prefer: return=representation` |

API công khai không yêu cầu đăng nhập. `anon` là vai trò Data API khi request không có user access token.

Quy ước trên dây:

- UUID là chuỗi chuẩn; `id` UUID khác `code` nghiệp vụ. Không dùng mã ngành làm FK.
- `date`: `YYYY-MM-DD`; `timestamptz`: ISO 8601 có múi giờ, ví dụ `2026-12-19T08:00:00Z`.
- `dataset_version` trong response RPC JSON là chuỗi số nguyên dương để tránh mất chính xác bigint ở JavaScript. Data API trực tiếp có thể trả JSON number; adapter phải từ chối giá trị ngoài miền số nguyên an toàn, không âm thầm làm tròn.
- `numeric` trên RPC có thể trả JSON number trong miền hữu hạn hợp lệ. Học phí theo VND/năm ở đầu vào lọc; không biểu diễn bằng chuỗi có dấu phân cách hoặc bằng triệu đồng.
- `null` nghĩa là chưa có thông tin; không dùng `0`, chuỗi rỗng hoặc chữ “Chưa có thông tin” thay `null`. Học phí `0` thực sự khác thiếu học phí.
- Chuỗi mã/tên được trim; mã chỉ có khoảng trắng bị từ chối. Mã được chuyển thành chữ hoa; kiểm tra duy nhất trên giá trị đã chuẩn hóa.
- Trường không khai báo trong payload RPC bị từ chối; trường hệ thống không do client ghi. PATCH bỏ trường nghĩa là giữ nguyên; đặt `null` chỉ được với trường nullable.

Không bọc mọi phản hồi bằng `{success,data}`. Giữ định dạng Supabase:

| Thao tác | Thành công | Dữ liệu SDK |
| --- | --- | --- |
| GET bảng / RPC `RETURNS TABLE` | `200`, JSON array; rỗng là `[]` | `data: Row[]` |
| POST bảng, `return=representation` | `201`, JSON array các hàng đã tạo | `data: Row[]` |
| PATCH bảng, `return=representation` | `200`, JSON array các hàng đã sửa | `data: Row[]` |
| RPC `RETURNS jsonb` | `200`, JSON object theo từng endpoint | `data: object` |
| RPC `submit_feedback RETURNS void` | `204`, không body | `data: null` |

`.single()` yêu cầu đúng một hàng và chuyển array thành object; 0/nhiều hàng có thể trả `PGRST116`/406. PATCH trả `[]` không được coi là đã lưu: có thể không tồn tại hoặc bị RLS lọc. Client phải xử lý như thao tác không cập nhật được bản ghi.

Client đọc danh sách theo trang bằng `limit` và `offset`; các ví dụ dùng `limit=50&offset=0`. Thứ tự sắp xếp phải ổn định, có khóa chính làm tiêu chí cuối. Khi cần tổng dùng `Prefer: count=exact` / SDK `{count:'exact'}` và đọc `Content-Range`; không suy tổng từ số hàng một trang.

## 2. Quyền và nguồn xác định Admin

| Tài nguyên / thao tác | Công khai / user không phải Admin | Admin hoạt động, phiên hợp lệ |
| --- | --- | --- |
| Danh mục và ánh xạ công khai | Đọc phần hoạt động, cha hoạt động | Đọc cả phần ngừng sử dụng |
| Thêm/sửa/ngừng danh mục, ánh xạ | Từ chối | Cho phép theo mục 7 |
| `region` | Đọc | Chỉ đọc |
| `dataset_version` | Đọc phiên bản hiện hành | Đọc phiên bản hiện hành; không ghi trực tiếp |
| `submit_feedback` | Thực thi | Cùng quyền công khai, không dùng để quản lý phản hồi |
| `list_feedback`, `get_dashboard` | Từ chối | Chỉ đọc dữ liệu được phép |
| Bảng gốc `feedback`, `admin_account` | Không CRUD trực tiếp | Không CRUD trực tiếp |
| Hồ sơ/điểm/lịch sử tư vấn cá nhân | Không có API lưu/đọc | Không có API lưu/đọc |
| Xóa cứng dữ liệu nghiệp vụ | Không có API | Không có API |

Nguồn quyền duy nhất là `admin_account(user_id, is_active)` phía server, liên kết `auth.users`. Mọi policy/RPC quản trị phải kiểm tra đồng thời:

1. `auth.uid()` hợp lệ và có `admin_account.is_active = true`.
2. `session_id` từ JWT thuộc chính user đó và phiên còn hợp lệ, chưa bị thu hồi/hết hạn theo chính sách Auth.
3. Quyền và dữ liệu đầu vào của thao tác cụ thể.

Không dùng `user_metadata`; `app_metadata.role` cũng không thay thế phép kiểm tra trên. Client xác định quyền quản trị qua `get_admin_context`; quyền được kiểm tra lại trên mọi request bảo vệ.

Helper đặc quyền nằm ở schema `private`, cố định `search_path`, cấp `EXECUTE` tối thiểu. RLS bật trên mọi bảng public. View nếu thêm phải giữ quyền người gọi/RLS. Bảng `feedback` và `admin_account` không được cấp CRUD trực tiếp cho vai trò client.

## 3. Danh mục endpoint

Các endpoint Data API và RPC bên dưới nằm dưới `/rest/v1`. Endpoint Auth dùng `/auth/v1`.

| Method | Endpoint | Quyền | Chức năng |
| --- | --- | --- | --- |
| POST | `/rpc/get_public_catalog` | Công khai | Danh mục môn, sở thích và khu vực |
| GET | `/dataset_version` | Công khai | Phiên bản dữ liệu hiện hành |
| POST | `/rpc/recommend_majors` | Công khai | Tính điểm, lọc và xếp hạng ngành |
| POST | `/rpc/get_major_detail` | Công khai | Chi tiết ngành và căn cứ ánh xạ |
| POST | `/rpc/submit_feedback` | Công khai | Gửi phản hồi |
| POST | `/auth/v1/token?grant_type=password` | Chưa đăng nhập | Đăng nhập bằng email/mật khẩu |
| POST | `/rpc/get_admin_context` | Admin | Thông tin quyền và phiên quản trị |
| POST | `/auth/v1/logout?scope=global` | Đã xác thực | Thu hồi phiên đăng nhập |
| PUT | `/auth/v1/user` | Đã xác thực | Đổi mật khẩu |
| GET, POST, PATCH | `/major` | Đọc công khai; ghi Admin | Ngành học |
| GET, POST, PATCH | `/university` | Đọc công khai; ghi Admin | Trường đại học |
| GET | `/region` | Công khai | Khu vực |
| GET, POST, PATCH | `/subject`, `/interest` | Đọc công khai; ghi Admin | Môn học và sở thích |
| GET, POST, PATCH | `/major_subject`, `/major_interest` | Đọc công khai; ghi Admin | Ánh xạ tư vấn |
| GET | `/program`, `/admission_info` | Công khai | Chương trình và thông tin tuyển sinh |
| POST | `/rpc/save_program` | Admin | Lưu chương trình và tuyển sinh trong một giao dịch |
| POST | `/rpc/list_feedback` | Admin | Danh sách phản hồi còn hạn |
| POST | `/rpc/get_dashboard` | Admin | Thống kê danh mục và phản hồi |

Quyền đọc công khai chỉ bao gồm bản ghi hoạt động có liên kết cha hoạt động. Admin hợp lệ được đọc cả bản ghi ngừng sử dụng. Không có endpoint ghi hồ sơ tư vấn, sửa điểm cá nhân, sửa phản hồi hoặc xóa cứng danh mục. `private.*` không phải endpoint HTTP.

## 4. Tư vấn công khai

### 4.1. Phiên tư vấn

Trước khi bắt đầu, hiển thị mục đích, giới hạn và thông tin xử lý dữ liệu. Bắt đầu sinh UUID ngẫu nhiên trong tab. Tiêu chí nháp, tiêu chí đã xác nhận, bộ lọc, kết quả và phiên bản chỉ lưu Session Storage.

- Chọn/bỏ chọn môn và sở thích từ danh mục hoạt động; loại trùng ở UI. RPC vẫn kiểm tra lại, từ chối UUID trùng/sai/ngừng sử dụng.
- Xác nhận sửa tiêu chí hợp lệ: vô hiệu kết quả cũ và yêu cầu tư vấn lại. Hủy: giữ tiêu chí và kết quả trước đó.
- Khi `dataset_version` thay đổi: giữ lựa chọn còn hợp lệ, đánh dấu kết quả cũ stale, không tự trình bày như kết quả mới. Lựa chọn bị ngừng phải được rà lại trước khi tư vấn.
- Kết thúc: xác nhận kết thúc, xóa mã phiên, nháp, tiêu chí, kết quả, bộ lọc và cờ đã phản hồi. Không gửi DELETE xóa phản hồi đã ghi nhận; phản hồi theo thời hạn riêng.

Không gửi `session_id` trong request tư vấn hoặc danh mục; chỉ gửi trong request phản hồi. Không đưa tiêu chí, kết quả, mã phiên hoặc góp ý vào URL/log ứng dụng.

### 4.2. `get_public_catalog`

Endpoint: `POST /rpc/get_public_catalog`. Quyền: công khai. Signature: `public.get_public_catalog() RETURNS jsonb`. Request: `{}`.

Response `200`:

```json
{
  "dataset_version": "22",
  "subjects": [
    {
      "id": "11111111-1111-4111-8111-111111111111",
      "code": "TOAN",
      "name": "Toán"
    }
  ],
  "interests": [
    {
      "id": "22222222-2222-4222-8222-222222222222",
      "code": "CONG_NGHE",
      "name": "Công nghệ"
    }
  ],
  "regions": [
    {
      "id": "33333333-3333-4333-8333-333333333333",
      "name": "Miền Nam"
    }
  ]
}
```

Chỉ trả subject/interest hoạt động, mỗi danh sách sắp theo `code ASC, id ASC`; region theo `name ASC, id ASC`. Một snapshot DB cho dữ liệu và phiên bản. Danh mục trống trả array rỗng. Chưa có phiên bản khởi tạo là lỗi cấu hình, không giả định version 1 ở client.

### 4.3. `recommend_majors`

Endpoint: `POST /rpc/recommend_majors`. Quyền: công khai.

```sql
public.recommend_majors(
  p_subject_ids uuid[],
  p_interest_ids uuid[],
  p_region_id uuid DEFAULT NULL,
  p_tuition_min numeric DEFAULT NULL,
  p_tuition_max numeric DEFAULT NULL,
  p_expected_version bigint DEFAULT NULL
) RETURNS jsonb
```

```json
{
  "p_subject_ids": [
    "11111111-1111-4111-8111-111111111111"
  ],
  "p_interest_ids": [
    "22222222-2222-4222-8222-222222222222"
  ],
  "p_region_id": null,
  "p_tuition_min": null,
  "p_tuition_max": 30000000,
  "p_expected_version": "22"
}
```

Validation phía server:

- Hai mảng bắt buộc, mỗi mảng ít nhất một UUID, không phần tử null hoặc trùng; toàn bộ ID phải tồn tại và hoạt động. Không âm thầm bỏ mã sai rồi thay mẫu số.
- Region null nghĩa là không lọc; UUID không tồn tại là lỗi. Mức học phí null nghĩa là không bật biên đó; mức 0 là biên hợp lệ. Số hữu hạn, không âm; min không vượt max.
- `p_expected_version` null cho lần tính mới theo snapshot hiện hành. Khi client truyền version, khác snapshot hiện hành trả `DATASET_CHANGED`, không trả kết quả mang nhãn version cũ. Client nên truyền version từ catalog đã nạp.
- Tất cả phép đọc/xếp hạng và version trong một snapshot nhất quán. Không ghi hồ sơ, tiêu chí, điểm hoặc kết quả vào bảng.

Quy tắc tính điểm và xếp hạng:

1. Chỉ xét ngành hoạt động và có ít nhất một ánh xạ hoạt động tới môn hoạt động **và** một ánh xạ hoạt động tới sở thích hoạt động. Thiếu ánh xạ thì loại, không coi như một lượt không khớp.
2. `M = số môn người dùng chọn có ánh xạ khớp / tổng số môn đã chọn`; `S` tương tự cho sở thích. `P = 100 × (0.5 × M + 0.5 × S)`.
3. Giữ `P >= 50`. Dùng tính toán chính xác đủ để so sánh; không làm tròn trước so ngưỡng hoặc xếp hạng.
4. Áp bộ lọc trên **toàn bộ tập đạt ngưỡng**, trước LIMIT 5. Cùng một chương trình hoạt động, thuộc ngành/trường hoạt động, phải thỏa mọi bộ lọc. Hai biên học phí phải cùng thỏa trên một dòng tuyển sinh đủ dữ liệu; không ghép min từ dòng này và max từ dòng khác.
5. Sắp `P DESC`, số môn khớp `DESC`, mã ngành `ASC`; sau đó lấy tối đa 5 ngành. Mỗi ngành chỉ xuất hiện một lần dù nhiều chương trình phù hợp.
6. Bộ lọc chỉ loại kết quả/chương trình, không thay đổi P hoặc số tiêu chí khớp. Client hiển thị P với hai số lẻ, không dùng P đã làm tròn để sắp lại.

Không bật lọc: ngành đủ điều kiện có thể được gợi ý dù chưa có chương trình. Có bất kỳ lọc nào: phải có chương trình thỏa lọc. Nếu bật học phí, dòng thiếu học phí/đơn vị hoặc không quy đổi được bị loại khỏi phép lọc; không coi là miễn phí. Với đơn vị lọc VND/năm, chỉ `tuition_unit = "VND/năm"` so sánh trực tiếp; không tự nhân học kỳ hoặc quy đổi tín chỉ.

Response `200`:

```json
{
  "dataset_version": "22",
  "threshold": 50,
  "limit": 5,
  "eligible_count": 1,
  "filtered_count": 1,
  "empty_reason": null,
  "results": [
    {
      "major": {
        "id": "44444444-4444-4444-8444-444444444444",
        "code": "7480201",
        "name": "Ngành minh họa"
      },
      "score": 100,
      "matched_subject_count": 1,
      "selected_subject_count": 1,
      "matched_interest_count": 1,
      "selected_interest_count": 1,
      "matched_subjects": [
        {
          "id": "11111111-1111-4111-8111-111111111111",
          "code": "TOAN",
          "name": "Toán",
          "rationale": "Căn cứ minh họa",
          "source_url": "https://example.org/mapping",
          "checked_at": "2026-12-18"
        }
      ],
      "matched_interests": [
        {
          "id": "22222222-2222-4222-8222-222222222222",
          "code": "CONG_NGHE",
          "name": "Công nghệ",
          "rationale": "Căn cứ minh họa",
          "source_url": "https://example.org/mapping",
          "checked_at": "2026-12-18"
        }
      ],
      "program_ids": [
        "55555555-5555-4555-8555-555555555555"
      ]
    }
  ]
}
```

`eligible_count`: số ngành đạt ngưỡng trước lọc; `filtered_count`: số còn lại sau lọc, trước Top 5. `empty_reason` là `"NO_ELIGIBLE_MAJOR"` khi không có ngành đạt ngưỡng; `"FILTERS_NO_MATCH"` khi có ngành đạt ngưỡng nhưng lọc hết; còn lại `null`. Không có kết quả trả `200` và `results: []`. `program_ids` gồm chương trình thỏa lọc, sắp `year DESC, code ASC, id ASC`; array rỗng nếu không lọc và chưa có chương trình.

### 4.4. `get_major_detail`

Endpoint: `POST /rpc/get_major_detail`. Quyền: công khai. Signature: `public.get_major_detail(p_major_id uuid, p_expected_version bigint) RETURNS jsonb`. Hai tham số bắt buộc; version là version của kết quả đang mở.

```json
{
  "p_major_id": "44444444-4444-4444-8444-444444444444",
  "p_expected_version": "22"
}
```

Response gồm:

| Trường | Kiểu / nội dung |
| --- | --- |
| `dataset_version` | Chuỗi version cùng snapshot |
| `major` | `id, code, name, description, careers, source_url, checked_at` |
| `subject_mappings` | Array `{subject:{id,code,name}, rationale, source_url, checked_at}`; chỉ ánh xạ và tiêu chí hoạt động |
| `interest_mappings` | Array tương tự, khóa `interest` |
| `programs` | Array `ProgramDetail` theo định nghĩa dưới |
| `notice_code` | `"MSG-01"`: thông tin chỉ mang tính tham khảo; cần xem đề án tuyển sinh chính thức |

`ProgramDetail` có `id, code, year, university:{id,code,name,address,website,region:{id,name}}, admissions:[{id,combinations,method,tuition,tuition_unit,source_url,checked_at}]`. Chỉ chương trình/trường/ngành hoạt động; programs theo `year DESC, code ASC, id ASC`, admissions theo `checked_at DESC, id ASC`. Nguồn và năm của từng thông tin phải hiển thị. Dữ liệu nullable giữ null. Không kết luận trúng tuyển.

Endpoint trả toàn bộ chi tiết công khai của ngành; `program_ids` ở kết quả xác định chương trình nào đang khớp bộ lọc. Client đánh dấu phần phù hợp, không suy rằng tất cả programs trong chi tiết đều khớp. Môn/sở thích khớp được lấy từ kết quả tư vấn; endpoint chi tiết không tự thay đổi điểm.

Version khác trả `DATASET_CHANGED`/409; ngành không có hoặc không công khai trả `NOT_FOUND`/404. Thiếu ánh xạ ở version mới được xử lý bằng tư vấn lại, không hiển thị kết quả cũ như hợp lệ.

## 5. Gửi phản hồi

Endpoint: `POST /rpc/submit_feedback`. Quyền: công khai.

```sql
public.submit_feedback(
  p_session_id uuid,
  p_is_helpful boolean,
  p_comment text DEFAULT NULL
) RETURNS void
```

```json
{
  "p_session_id": "66666666-6666-4666-8666-666666666666",
  "p_is_helpful": true,
  "p_comment": "Phần giải thích dễ hiểu."
}
```

Quyền thực thi: `anon`, `authenticated`. Không cấp quyền INSERT trực tiếp bảng `feedback`. `p_session_id` và `p_is_helpful` bắt buộc; `false` hợp lệ, không kiểm bằng truthiness. `p_comment` null hoặc 0–500 ký tự Unicode theo `char_length` của PostgreSQL; Client đếm code point tương ứng, không mặc định dùng UTF-16 `.length`. Không trim rồi cắt bỏ phần dư để hợp thức hóa góp ý >500 ký tự.

Server tạo `feedback_id`, `created_at`. UNIQUE `session_id` bảo đảm một hàng cho cùng mã phiên kể cả request đồng thời; trùng trả `23505`/409, mã nghiệp vụ `FEEDBACK_ALREADY_SUBMITTED`. Lỗi đầu vào `22023`/400 hoặc constraint tương đương, không ghi hàng. Thành công trả `204`, không có body. Client đánh dấu phiên đã gửi phản hồi.

Nếu mất kết nối sau khi gửi: có thể request đã commit. Khi người dùng thử lại phải giữ **cùng UUID**, không tạo mã mới để né lỗi trùng. Mã UUID tự sinh chỉ chống trùng theo mã phiên; không chứng minh một người thật hoặc một lượt tư vấn đã diễn ra. Giới hạn duy nhất theo mã phiên không thay thế rate limit.

Giao diện cảnh báo không nhập họ tên, liên hệ hoặc định danh. Góp ý là dữ liệu không tin cậy: không chèn HTML, không render bằng `dangerouslySetInnerHTML`, không ghi nội dung vào log. Chỉ trả dữ liệu đã che/ẩn qua `list_feedback`.

## 6. Auth và phiên Admin

### 6.1. Đăng nhập và kiểm quyền

Auth SDK là giao tiếp chính, không viết RPC SQL nhận mật khẩu:

```ts
const login = await supabase.auth.signInWithPassword({ email, password });
if (login.error) throw login.error;
const context = await supabase.rpc('get_admin_context', {});
// Chỉ mở giao diện Admin khi context hợp lệ; lỗi thì khóa giao diện quản trị.
```

Auth HTTP tương ứng: `POST /auth/v1/token?grant_type=password`, body `{email,password}`. Auth trả user/session theo SDK, không theo envelope nghiệp vụ tự định nghĩa. Không log token hoặc email/mật khẩu nhập sai.

Endpoint: `POST /rpc/get_admin_context`, request `{}`. Signature: `public.get_admin_context() RETURNS jsonb`, chỉ `authenticated` được EXECUTE; bên trong bắt buộc kiểm quyền Admin và phiên. Response `200`:

```json
{
  "user_id": "77777777-7777-4777-8777-777777777777",
  "email": "admin@example.test",
  "is_admin": true,
  "server_time": "2026-12-19T08:00:00Z"
}
```

User không có quyền/đã bị ngừng: `42501`/403. JWT không hợp lệ/hết hạn có thể bị gateway từ chối 401 trước khi RPC chạy. Không có response “Admin = true” chỉ dựa vào metadata hoặc email trùng.

Khi tải lại trang, Client kiểm user/phiên qua Auth và gọi lại context; token lưu ở client không tự chứng minh quyền còn hiệu lực. Mỗi thao tác bảo vệ vẫn phải kiểm quyền phía DB. Tắt đăng ký công khai; cấp sẵn một Admin bằng quy trình tin cậy ngoài API frontend. Không công bố chức năng quản lý nhiều Admin, tự cấp role hoặc khôi phục tài khoản trong contract này.

### 6.2. Đăng xuất

Gọi `supabase.auth.signOut({scope:'global'})`; Auth HTTP tương ứng `POST /auth/v1/logout?scope=global`. Đăng xuất thu hồi mọi phiên của tài khoản.

Client khóa giao diện ngay khi người dùng yêu cầu; chỉ ghi nhận server logout hoàn tất khi Auth xác nhận. Mạng lỗi: hiển thị chưa xác nhận thu hồi, cho thử lại, không báo “đã thu hồi mọi phiên”. Access JWT đã phát hành có thể còn hạn; policy/helper kiểm phiên phía server phải từ chối phiên đã thu hồi trên mọi đường Admin. Token của phiên đã thu hồi không được phép truy cập Data API/RPC quản trị.

### 6.3. Đổi mật khẩu

Input giao diện: mật khẩu hiện tại, mật khẩu mới, xác nhận mật khẩu mới. Không lưu các giá trị này vào Session Storage. Client kiểm tra xác nhận khớp và mật khẩu mới khác mật khẩu cũ. Chính sách độ dài/độ mạnh được áp dụng ở Auth; mật khẩu mới có ít nhất 12 ký tự.

```ts
const changed = await supabase.auth.updateUser({
  password: newPassword,
  current_password: currentPassword,
});
if (changed.error) throw changed.error;
const revoked = await supabase.auth.signOut({ scope: 'global' });
if (revoked.error) {
  // Mật khẩu có thể đã đổi; thu hồi phiên chưa được xác nhận.
  // Khóa UI, báo trạng thái riêng và xử lý thu hồi, không báo hoàn tất đổi mật khẩu.
  throw revoked.error;
}
```

HTTP đổi mật khẩu: `PUT /auth/v1/user`, JWT của chính user, JSON `{password,current_password}`. Auth phải bật **Require current password** để bỏ trường hoặc gửi sai mật khẩu hiện tại vẫn bị từ chối trực tiếp ở API. Chỉ gọi `signInWithPassword` ở Client rồi `updateUser({password})` không đủ bảo đảm điều kiện này.

Hậu điều kiện: mật khẩu mới hiệu lực, mọi phiên cũ mất quyền quản trị, yêu cầu đăng nhập lại. Trigger phía database vô hiệu quyền Admin của tất cả phiên hiện có trong cùng giao dịch đổi mật khẩu; token refresh cho cùng phiên không khôi phục quyền. Client vẫn gọi global sign-out để thu hồi phiên Auth. Nếu bước này lỗi, Client phân biệt **đã đổi mật khẩu / chưa xác nhận đăng xuất Auth**, khóa UI và cho phép thử đăng xuất lại. Không retry đổi mật khẩu cũ sau khi thao tác đổi đã thành công.

Giới hạn thử sai, thời gian khóa và thời hạn phiên tuân theo cấu hình Auth. Request bị giới hạn trả 429.

## 7. Danh mục và ánh xạ

### 7.1. Đường đọc/ghi và giao dịch

GET bảng danh mục công khai vẫn chịu RLS theo người gọi. Admin hợp lệ đọc được cả `is_active=false`. Mọi đường ghi phải áp dụng validation phía server tại mục 7.3.

| Resource | GET | POST/PATCH | Khóa để PATCH |
| --- | --- | --- | --- |
| `major` | Danh sách/chi tiết, lọc `code`, `name`, `is_active` | Tạo/sửa/ngừng | `id=eq.<uuid>` |
| `university` | Lọc tên/mã/khu vực/trạng thái | Tạo/sửa/ngừng | `id=eq.<uuid>` |
| `subject`, `interest` | Lọc tên/mã/trạng thái | Tạo/sửa/ngừng | `id=eq.<uuid>` |
| `major_subject` | Lọc `major_id`, `subject_id`, trạng thái | Thêm/sửa căn cứ/ngừng cặp | Cả `major_id` **và** `subject_id` |
| `major_interest` | Lọc `major_id`, `interest_id`, trạng thái | Thêm/sửa căn cứ/ngừng cặp | Cả `major_id` **và** `interest_id` |
| `program`, `admission_info` | Đọc theo ngành/trường/năm/chương trình | Ghi qua `save_program`, mục 7.4 | Không PATCH trực tiếp |
| `region`, `dataset_version` | Chỉ đọc | Không có | — |

Ví dụ GET: `/major?select=id,code,name,is_active&order=code.asc,id.asc&limit=50&offset=0`. Tìm tên dùng SDK `.ilike('name', pattern)` sau xử lý ký tự wildcard phù hợp; truyền giá trị bằng API tham số, không nối SQL. Công khai không thể lấy dữ liệu ngừng chỉ bằng `is_active=eq.false`.

Ghi đơn bản ghi gửi `Prefer: return=representation`, explicit `select` và lọc khóa chính. `is_active=false` là ngừng sử dụng, không DELETE. Không UPSERT cặp ánh xạ trùng để che lỗi tạo mới: tạo trùng phải báo conflict; khôi phục cặp ngừng bằng PATCH có chủ đích. Khóa UUID/khóa ghép bất biến; đổi liên kết mapping bằng tạo cặp mới rồi ngừng cặp cũ trong RPC transaction nếu thao tác UI yêu cầu cả hai cùng thành công.

Mỗi lần ghi thành công phải cập nhật dataset_version trong cùng transaction; rollback cả dữ liệu và version nếu bất kỳ kiểm tra nào lỗi. Version tăng đơn điệu, không yêu cầu liên tiếp đúng +1 cho một lần bấm vì một transaction có thể chạm nhiều hàng. Client đọc lại version hiện hành sau commit; đó là version mới nhất toàn hệ thống, có thể đã gồm thay đổi của Admin khác/thiết bị khác. Không tự tăng biến version trong tab thay cho DB.

### 7.2. Schema đọc và payload ghi

Các trường `id` mặc định server tạo khi thêm; không gửi trong body ghi đơn bảng. `is_active` mặc định true. Payload PATCH có thể chứa tập con các trường được phép sửa, nhưng hàng sau PATCH vẫn phải thỏa toàn bộ ràng buộc.

| Bảng | Trường đọc | Trường ghi / kiểm tra |
| --- | --- | --- |
| `major` | `id, code, name, description, careers, source_url, checked_at, is_active` | `code` chuỗi ≤20; `name,description,careers,source_url,checked_at` bắt buộc; `is_active` bool |
| `university` | `id, code, name, address, region_id, website, is_active` | `code` ≤30; `name,address,region_id,website` bắt buộc; `is_active` bool |
| `subject` / `interest` | `id, code, name, is_active` | `code` ≤30, `name` bắt buộc, `is_active` bool |
| `major_subject` | `major_id, subject_id, rationale, source_url, checked_at, version, is_active` | POST cần hai FK và `rationale,source_url,checked_at`; PATCH chỉ căn cứ/nguồn/ngày/trạng thái; `version` server quản lý |
| `major_interest` | `major_id, interest_id, rationale, source_url, checked_at, version, is_active` | Như trên với `interest_id` |
| `program` | `id, major_id, university_id, code, year, is_active` | Chỉ ghi bằng RPC; `code` ≤50; `year` nguyên 1900–9999 |
| `admission_info` | `id, program_id, combinations, method, tuition, tuition_unit, source_url, checked_at` | Chỉ ghi bằng RPC; `combinations,method,tuition,tuition_unit` nullable; nguồn/ngày bắt buộc |
| `region` | `id, name` | Không ghi qua API ứng dụng |
| `dataset_version` | `version, updated_at` | Chỉ đọc version hiện hành |

### 7.3. Validation bắt buộc ở server

- Mã duy nhất theo từng bảng; `program` duy nhất tổ hợp `(university_id, major_id, code, year)`. Mã được trim và chuyển thành chữ hoa; giữ số 0 đầu. Tên subject/interest không trùng sau trim/lower trong chính danh mục đó. Hai bảng là hai namespace có kiểu rõ ràng, không suy loại từ tiền tố ID.
- FK tồn tại. Bật/tạo chương trình hoặc mapping phải tham chiếu cha đang hoạt động. Ngừng cha không xóa/chuyển khóa liên kết; public read/ranking loại cả dữ liệu con tương ứng.
- `source_url` và `website`: URL tuyệt đối HTTP(S), không chấp nhận `javascript:`, `data:` hoặc chuỗi rỗng. Nguồn dữ liệu phải là nguồn chính thức đã được kiểm chứng.
- `checked_at` hợp lệ, không vượt ngày hiện tại theo UTC của server. Nguồn/ngày bắt buộc cho ngành, thông tin tuyển sinh và mọi mapping.
- `combinations`: null hoặc array không rỗng, phần tử text trim không rỗng và không trùng; không tự suy mã tổ hợp chưa được dữ liệu nguồn xác nhận. `method`: null hoặc chuỗi không rỗng.
- `tuition`: null hoặc số không âm trong miền numeric(14,2), tối đa hai chữ số thập phân; không âm thầm làm tròn đầu vào. `tuition` null khi và chỉ khi `tuition_unit` null. Đơn vị khác VND/năm vẫn có thể lưu để hiển thị nguồn nhưng không tự quy đổi khi lọc.
- Không cho client sửa `dataset_version`, timestamp hệ thống, user/role hoặc phiên bản mapping. Cần column grants/trigger/RPC phù hợp để request Data API thủ công cũng không ghi được các trường này.
- Mapping thiếu một nhóm sau khi ngừng không làm mất hàng ngành; trạng thái thiếu ánh xạ được phản ánh trong `get_dashboard` và ngành bị loại khỏi tư vấn mới. Sau lưu, Client đọc `get_dashboard` để cập nhật cảnh báo ngành thiếu ánh xạ; lỗi tải dashboard không biến một lần lưu đã commit thành chưa lưu.

Các kiểm tra active của cha và dữ liệu/version cần bảo vệ trước thay đổi đồng thời bằng cơ chế transaction/khóa phù hợp ở DB. Validation tại client không thay thế kiểm tra trong giao dịch phía server.

Ví dụ tạo ngành, dữ liệu minh họa:

```http
POST /rest/v1/major?select=id,code,name,description,careers,source_url,checked_at,is_active
apikey: <publishable-key>
Authorization: Bearer <admin-user-access-token>
Content-Type: application/json
Prefer: return=representation

{
  "code": "7480201",
  "name": "Ngành minh họa",
  "description": "Mô tả minh họa",
  "careers": "Định hướng minh họa",
  "source_url": "https://example.org/catalog",
  "checked_at": "2026-12-18",
  "is_active": true
}
```

Response `201`: array một hàng cùng các trường đã select, thêm `id` server tạo. Trùng mã: `23505`/409. Ví dụ ngừng mapping: `PATCH /major_subject?major_id=eq.<major-uuid>&subject_id=eq.<subject-uuid>` với `{"is_active":false}`; không chỉ lọc một nửa khóa ghép.

### 7.4. `save_program`

Endpoint: `POST /rpc/save_program`. Signature: `public.save_program(p_program jsonb, p_admissions jsonb DEFAULT '[]'::jsonb) RETURNS jsonb`. Chỉ Admin hợp lệ. `p_admissions` là JSON array các object, không phải chuỗi JSON.

```json
{
  "p_program": {
    "id": null,
    "major_id": "44444444-4444-4444-8444-444444444444",
    "university_id": "88888888-8888-4888-8888-888888888888",
    "code": "CT-MINH-HOA",
    "year": 2026,
    "is_active": true
  },
  "p_admissions": [
    {
      "id": null,
      "combinations": [
        "A00"
      ],
      "method": "Phương thức minh họa",
      "tuition": 25000000,
      "tuition_unit": "VND/năm",
      "source_url": "https://example.org/admissions/2026",
      "checked_at": "2026-12-18"
    }
  ]
}
```

Quy tắc:

- `p_program.id` null/không có: tạo; UUID có giá trị: sửa đúng hàng, không có trả NOT_FOUND. Các trường còn lại là bản đầy đủ, bắt buộc, không phải PATCH.
- Mỗi admission `id` null/không có: thêm; có ID: cập nhật đúng admission của chính chương trình đó. Không đổi `program_id` của admission, không nhận `program_id` từ body để ghi sang chương trình khác. ID admission trùng trong cùng request bị từ chối.
- `p_admissions=[]` nghĩa là không thêm/sửa dòng tuyển sinh; các dòng có sẵn được giữ nguyên. Dòng bị bỏ khỏi request không bị xóa. Sửa admission gửi đủ trường của nó, nullable phải khai báo rõ null.
- Chương trình có thể chưa có dòng tuyển sinh; Client hiển thị chưa có thông tin. Muốn ngừng chương trình gửi `is_active=false`; không xóa cứng program/admission. Không có thao tác ngừng riêng từng admission.
- Validate toàn bộ rồi ghi program, admissions và version trong cùng transaction. Bất kỳ FK/trùng mã/nguồn/học phí sai nào đều rollback tất cả. Trả version của transaction đã commit, không phải giá trị tăng ở Client.

Response `200`:

| Trường | Kiểu | Nội dung |
| --- | --- | --- |
| `dataset_version` | string | Phiên bản sau khi lưu |
| `program` | object | Bản ghi chương trình theo schema ở mục 7.2 |
| `admissions` | array | Các dòng tuyển sinh đã tạo/sửa trong request; rỗng nếu không tác động dòng nào |

Đọc toàn bộ thông tin tuyển sinh của chương trình qua `GET /admission_info?program_id=eq.<uuid>`.

Vai trò client không được INSERT/UPDATE trực tiếp `program` hoặc `admission_info`; các thay đổi được thực hiện qua `save_program`.

## 8. Phản hồi Admin và Dashboard

### 8.1. `list_feedback`

Endpoint: `POST /rpc/list_feedback`. Quyền: Admin.

```sql
public.list_feedback(
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL,
  p_is_helpful boolean DEFAULT NULL
) RETURNS TABLE (
  feedback_id uuid, is_helpful boolean, created_at timestamptz, comment text
)
```

Chỉ Admin hợp lệ; không cho đọc trực tiếp `feedback`. Request:

```json
{
  "p_from": "2026-12-01T00:00:00+07:00",
  "p_to": "2026-12-20T00:00:00+07:00",
  "p_is_helpful": null
}
```

Khoảng thời gian `[p_from,p_to)`: từ ngày gồm đầu ngày; đến ngày ở UI được đổi sang đầu ngày kế tiếp theo `Asia/Ho_Chi_Minh`, không nối tùy tiện `23:59:59`. Null là không đặt biên đó, nhưng luôn giới hạn bởi thời hạn 90 ngày. `p_is_helpful=false` là chỉ “Chưa hữu ích”; null là tất cả. Có cả hai biên phải `p_from < p_to`, sai trả INVALID_INPUT.

Response `200`: array `{feedback_id,is_helpful,created_at,comment}`; không có `session_id`, tiêu chí, kết quả, user hoặc định danh khác. Chỉ hàng `created_at > transaction_timestamp() - interval '90 days'`; đúng mốc 90 ngày đã hết hạn. Góp ý che được an toàn thì trả bản đã che; không chắc chắn trả `comment:null`.

Sắp `created_at DESC, feedback_id DESC` để phân trang ổn định khi trùng timestamp. Dùng PostgREST `order=created_at.desc,feedback_id.desc&limit=50&offset=0` hoặc SDK `.order(...).range(0,49)` trên RPC table-valued. Quy định count là tổng sau lọc, trước phân trang; không tính Dashboard từ một trang list_feedback. Danh sách rỗng trả `[]`. Không có API sửa/xóa phản hồi dành cho Admin.

### 8.2. `get_dashboard`

Endpoint: `POST /rpc/get_dashboard`. Signature: `public.get_dashboard(p_from timestamptz DEFAULT NULL, p_to timestamptz DEFAULT NULL) RETURNS jsonb`. Chỉ Admin hợp lệ. Request thời gian giống list_feedback, không có lọc `is_helpful` vì Dashboard phải tính cả hai nhóm.

```json
{
  "dataset_version": "22",
  "as_of": "2026-12-19T08:00:00Z",
  "catalog": {
    "active_majors": 20,
    "active_universities": 3,
    "ready_majors": 18,
    "missing_mapping_majors": [
      {
        "id": "44444444-4444-4444-8444-444444444444",
        "code": "7480201",
        "name": "Ngành minh họa",
        "missing_subject": true,
        "missing_interest": false
      },
      {
        "id": "99999999-9999-4999-8999-999999999999",
        "code": "7480101",
        "name": "Ngành minh họa khác",
        "missing_subject": false,
        "missing_interest": true
      }
    ],
    "coverage_percent": 90
  },
  "feedback": {
    "from": "2026-12-01T00:00:00+07:00",
    "to": "2026-12-20T00:00:00+07:00",
    "total": 10,
    "helpful": 8,
    "not_helpful": 2,
    "helpful_percent": 80
  }
}
```

Mọi chỉ số lấy trong một snapshot. `ready_majors` là ngành active đủ hai nhóm ánh xạ active tới tiêu chí active. Số ngành thiếu = độ dài array `missing_mapping_majors`; cộng số đủ phải bằng `active_majors`. Array này sắp `code ASC,id ASC`.

`coverage_percent = ready_majors / active_majors × 100`; `helpful_percent = helpful / total × 100`; mẫu số 0 trả null, không trả 0%. `total = helpful + not_helpful`, chỉ đếm phản hồi còn hạn và trong khoảng lọc. Server trả tỷ lệ chưa làm tròn; Client làm tròn để hiển thị. Lỗi truy vấn không được thay bằng số 0.

Bộ lọc thời gian chỉ tác động `feedback`; `catalog` là hiện trạng tại `as_of`. `from/to` echo các biên yêu cầu hoặc null; điều kiện 90 ngày vẫn áp riêng, không ngụ ý dữ liệu trước thời hạn đã được giữ.

### 8.3. Hết hạn phản hồi

Đường đọc luôn loại bản ghi hết hạn dù job dọn chậm. Job tin cậy phải xóa chi tiết `created_at <= now() - interval '90 days'`; chỉ vận hành phía server, không mở endpoint purge cho frontend. API không cung cấp thống kê lịch sử cho phản hồi đã hết hạn.

Thời hạn truy xuất không phụ thuộc lịch dọn dữ liệu: bản ghi hết hạn luôn bị loại khỏi response.

## 9. Lỗi

Data API/RPC trả lỗi theo định dạng PostgREST. `code` là SQLSTATE hoặc PGRST; lỗi nghiệp vụ RPC dùng `PT400`, `PT404` hoặc `PT409` và mã ổn định trong `message`.

```json
{
  "code": "PT409",
  "message": "DATASET_CHANGED",
  "details": null,
  "hint": null
}
```

Client phân loại lỗi bằng mã và endpoint. `details`/`hint` có thể thiếu hoặc null; không hiển thị hoặc log nguyên văn dữ liệu hàng vi phạm. Lỗi Auth giữ định dạng của Supabase Auth.

| Điều kiện | HTTP | Mã raw | Mã nghiệp vụ tại client |
| --- | --- | --- | --- |
| Tiêu chí thiếu/sai/trùng/ngừng sử dụng | 400 | `22023` hoặc `PT400` + `INVALID_CRITERIA` | `INVALID_CRITERIA` |
| UUID/kiểu dữ liệu sai | 400 | `22P02` | `INVALID_INPUT` |
| Bộ lọc sai | 400 | `PT400` + `INVALID_FILTER` | `INVALID_FILTER` |
| Thiếu trường, vi phạm constraint hoặc dữ liệu danh mục sai | 400 | `23502`, `23514`, `PT400` | `INVALID_CATALOG_DATA` |
| Góp ý không hợp lệ | 400 | `22023` hoặc constraint tương ứng trên endpoint gửi phản hồi | `INVALID_FEEDBACK` |
| Gửi lại cùng mã phiên | 409 | `23505` trên endpoint gửi phản hồi | `FEEDBACK_ALREADY_SUBMITTED` |
| Trùng khóa danh mục | 409 | `23505` trên endpoint ghi danh mục | `DUPLICATE_CATALOG_KEY` |
| Liên kết không hợp lệ | 409 | `23503` | `INVALID_REFERENCE` |
| Dữ liệu đã đổi phiên bản | 409 | `PT409` + `DATASET_CHANGED` | `DATASET_CHANGED` |
| Bản ghi không tồn tại hoặc không công khai | 404 | `PT404` + `NOT_FOUND` | `NOT_FOUND` |
| JWT không hợp lệ/hết hạn | 401 | Ví dụ `PGRST301` | `SESSION_EXPIRED` |
| Không có quyền hoặc phiên đã thu hồi | 403; có thể 401 nếu chưa xác thực | `42501` | `FORBIDDEN` |
| Đăng nhập thất bại | Theo Auth | Mã lỗi Auth | `LOGIN_FAILED` |
| Request bị giới hạn | 429 | Mã lỗi Auth/gateway | `RATE_LIMITED` |
| Đổi mật khẩu thất bại | Theo Auth | Mã lỗi Auth | `PASSWORD_CHANGE_FAILED` |
| Không có hàng cập nhật / không đúng một hàng với `.single()` | 200/[] hoặc 406 | `PGRST116` nếu dùng `.single()` | `ROW_NOT_AVAILABLE` |
| Mạng, timeout hoặc lỗi server | Không có response hoặc 5xx | Theo gateway/server | `TEMPORARY_FAILURE` |

Các mã nghiệp vụ tại client là kết quả ánh xạ nội bộ, không phải trường bổ sung trong response server. Không có kết quả tư vấn hoặc danh sách trống trả 200 và array rỗng, không phải 404. Lỗi function/schema cache là lỗi tích hợp, không được chuyển thành danh sách rỗng.

Chỉ tự retry có giới hạn đối với thao tác đọc gặp lỗi tạm thời. Không tự retry ghi danh mục sau timeout khi chưa xác định request đã commit; đọc lại theo khóa nghiệp vụ trước. Gửi lại phản hồi phải giữ cùng mã phiên. Không tự retry lỗi quyền, validation, trùng khóa hoặc sai phiên bản.
