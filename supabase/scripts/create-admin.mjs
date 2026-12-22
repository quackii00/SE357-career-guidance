import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL: url,
  SUPABASE_SECRET_KEY: secret,
  SUPABASE_ADMIN_EMAIL: email,
  SUPABASE_ADMIN_PASSWORD: password,
  SUPABASE_ADMIN_USER_ID: existingUserId,
} = process.env;

async function main() {
  if (!url || !secret || !email) {
    throw new Error('Cần SUPABASE_URL, SUPABASE_SECRET_KEY và SUPABASE_ADMIN_EMAIL.');
  }
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' && !(
    parsed.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
  )) {
    throw new Error('Hosted Supabase cần HTTPS; HTTP chỉ dùng cho loopback local.');
  }
  if (!existingUserId && (!password || [...password].length < 12)) {
    throw new Error('Mật khẩu Admin mới cần ít nhất 12 ký tự.');
  }
  const client = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: accounts, error: accountError } = await client
    .from('admin_account').select('user_id').eq('is_active', true).limit(1);
  if (accountError) throw new Error('Không đọc được quyền Admin. Kiểm tra migration và khóa server.');
  if (accounts.length && accounts[0].user_id !== existingUserId) {
    throw new Error('Đã có Admin hoạt động. Không tự tạo tài khoản thứ hai.');
  }

  let user;
  if (existingUserId) {
    const { data, error } = await client.auth.admin.getUserById(existingUserId);
    if (error || data.user?.email?.toLowerCase() !== email.toLowerCase()) {
      throw new Error('Auth user không tồn tại hoặc email không khớp.');
    }
    user = data.user;
  } else {
    const { data, error } = await client.auth.admin.createUser({
      email, password, email_confirm: true,
    });
    if (error || !data.user) {
      throw new Error('Không tạo được Auth user. Kiểm tra cấu hình hoặc dùng ID của user đã tồn tại.');
    }
    user = data.user;
  }

  if (!accounts.length) {
    const { error } = await client.from('admin_account').upsert({ user_id: user.id, is_active: true });
    if (error) {
      throw new Error(`Auth user đã có, nhưng chưa cấp quyền. Chạy lại với SUPABASE_ADMIN_USER_ID=${user.id}.`);
    }
  }
  const { data: verified, error: verifyError } = await client.from('admin_account')
    .select('user_id,is_active').eq('user_id', user.id).single();
  if (verifyError || !verified.is_active) throw new Error('Chưa xác minh được quyền Admin.');
  console.log(`Admin đã sẵn sàng. User ID: ${user.id}`);
}

main().catch(error => {
  // Never print provider responses, environment variables, passwords or API keys.
  console.error(error.message);
  process.exitCode = 1;
});
