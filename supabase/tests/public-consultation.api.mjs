// Local HTTP/SDK smoke test only. Requires migrated, seeded disposable Supabase.
// Run from supabase/: node --env-file=.env.local tests/public-consultation.api.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publishable } = process.env;
assert(url && publishable, 'Cần SUPABASE_URL và SUPABASE_PUBLISHABLE_KEY của local.');
const parsed = new URL(url);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) &&
  ['http:', 'https:'].includes(parsed.protocol) && !parsed.username && !parsed.password,
  'Chỉ kiểm thử Supabase local; không chạy trên hosted.');
if (!publishable.startsWith('sb_publishable_')) {
  const parts = publishable.split('.');
  let role;
  try { role = JSON.parse(Buffer.from(parts[1] ?? '', 'base64url').toString()).role; } catch { /* invalid key */ }
  assert(parts.length === 3 && role === 'anon', 'Chỉ chấp nhận publishable key hoặc legacy anon key.');
}
const client = createClient(url, publishable, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
let passed = 0;
function check(condition, name) {
  assert(condition, name);
  console.log('PASS:', name);
  passed++;
}
function success(result, status, name) {
  check(!result.error && result.status === status,
    name + ' (HTTP ' + result.status + ', mã lỗi ' + (result.error?.code ?? '-') + ')');
  return result.data;
}
function failure(result, status, code, message, name) {
  check(result.status === status && result.error?.code === code &&
    (message === null || result.error.message === message), name);
}
const rpc = (name, args = {}) => client.rpc(name, args);
const catalog = success(await rpc('get_public_catalog'), 200, 'Đọc danh mục công khai');
check(typeof catalog.dataset_version === 'string' && /^[1-9]\d*$/.test(catalog.dataset_version) &&
  Array.isArray(catalog.subjects) && Array.isArray(catalog.interests) && Array.isArray(catalog.regions),
  'Định dạng danh mục và version');
const subject = catalog.subjects.find(x => x.code === 'TOAN');
const interest = catalog.interests.find(x => x.code === 'TECH');
assert(subject && interest, 'Cần seed local của Hải (TOAN và TECH).');
const payload = {
  p_subject_ids: [subject.id],
  p_interest_ids: [interest.id],
  p_expected_version: catalog.dataset_version,
};
const ranking = success(await rpc('recommend_majors', payload), 200, 'Tư vấn công khai không đăng nhập');
check(ranking.dataset_version === catalog.dataset_version && ranking.threshold === 50 && ranking.limit === 5 &&
  ranking.results.length > 0 && ranking.results.length <= 5 &&
  ranking.results.every(x => x.score >= 50 && x.score <= 100) &&
  new Set(ranking.results.map(x => x.major.id)).size === ranking.results.length,
  'Phiên bản, ngưỡng, số lượng và mã ngành không trùng');
for (let i = 1; i < ranking.results.length; i++) {
  const a = ranking.results[i - 1], b = ranking.results[i];
  check(a.score > b.score || (a.score === b.score &&
    (a.matched_subject_count > b.matched_subject_count ||
      (a.matched_subject_count === b.matched_subject_count && a.major.code <= b.major.code))),
    'Thứ tự xếp hạng ' + i);
}
const majorId = ranking.results[0].major.id;
const detail = success(await rpc('get_major_detail', {
  p_major_id: majorId, p_expected_version: catalog.dataset_version,
}), 200, 'Chi tiết ngành');
check(detail.major.id === majorId && detail.notice_code === 'MSG-01' &&
  Array.isArray(detail.subject_mappings) && Array.isArray(detail.interest_mappings) &&
  Array.isArray(detail.programs), 'Chi tiết và thông báo tham khảo');
const empty = success(await rpc('recommend_majors', {
  ...payload, p_tuition_min: 999999999999,
}), 200, 'Bộ lọc không khớp trả HTTP 200');
check(empty.results.length === 0 && empty.empty_reason === 'FILTERS_NO_MATCH', 'Lý do rỗng đúng');
failure(await rpc('recommend_majors', { ...payload, p_subject_ids: [] }),
  400, 'PT400', 'INVALID_CRITERIA', 'Từ chối thiếu tiêu chí');
failure(await rpc('recommend_majors', { ...payload, p_tuition_max: -1 }),
  400, 'PT400', 'INVALID_FILTER', 'Từ chối học phí âm');
failure(await rpc('recommend_majors', { ...payload, p_expected_version: '0' }),
  409, 'PT409', 'DATASET_CHANGED', 'Từ chối phiên bản cũ');
failure(await rpc('get_major_detail', { p_major_id: randomUUID(), p_expected_version: catalog.dataset_version }),
  404, 'PT404', 'NOT_FOUND', 'Từ chối ngành không tồn tại');
const session = randomUUID();
const feedback = { p_session_id: session, p_is_helpful: false, p_comment: '[TEST] Phản hồi tự động trên local.' };
const result = await rpc('submit_feedback', feedback);
check(!result.error && result.status === 204 && result.data === null, 'Gửi phản hồi trả 204');
failure(await rpc('submit_feedback', feedback), 409, '23505', null, 'Không gửi trùng mã phiên');
failure(await rpc('submit_feedback', { ...feedback, p_session_id: randomUUID(), p_comment: 'x'.repeat(501) }),
  400, '22023', null, 'Từ chối góp ý 501 ký tự');
const hidden = await client.from('feedback').select('feedback_id').limit(1);
check(hidden.error?.code === '42501' && [401, 403].includes(hidden.status), 'Ẩn bảng phản hồi gốc');
console.log('Tổng số kiểm tra HTTP đạt:', passed);
console.log('Lưu ý: giữ lại một phản hồi giả [TEST] trong DB local; không có dữ liệu thật.');
