import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const {
  SUPABASE_URL: url,
  SUPABASE_SECRET_KEY: secret,
  SUPABASE_PUBLISHABLE_KEY: publishable,
  SUPABASE_ADMIN_EMAIL: email,
  SUPABASE_ADMIN_PASSWORD: password,
} = process.env;
const parsed = new URL(url);
assert(['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname), 'Auth tests only run against local Supabase');
assert(secret && publishable && email && password, 'Local API keys and demo Admin credentials are required');
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const server = createClient(url, secret, options);
const publicClient = createClient(url, publishable, options);
const admin = createClient(url, publishable, options);
const ordinary = createClient(url, publishable, options);
const secondAdmin = createClient(url, publishable, options);
const suffix = randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
const testCode = `T28_HTTP_${suffix}`;
const ordinaryEmail = `task28-${suffix.toLowerCase()}@example.test`;
const testPassword = randomUUID() + 'aA!';
let ordinaryId;
let accidentalSignupId;
let subjectId;
let adminUserId;
let changedPassword = false;
const newPassword = randomUUID() + 'bB!';
const tokenClient = token => createClient(url, publishable, {
  ...options, global: { headers: { Authorization: `Bearer ${token}` } },
});

try {
  const catalog = await publicClient.from('subject').select('id,code').limit(1);
  assert.equal(catalog.error, null, 'Anon can read active catalog over HTTP');
  assert.equal((await publicClient.from('feedback').select('*')).error?.code, '42501', 'Anon cannot read raw feedback');

  const signup = await publicClient.auth.signUp({ email: `signup-${ordinaryEmail}`, password: testPassword });
  accidentalSignupId = signup.data.user?.id;
  assert.equal(signup.error?.code, 'signup_disabled', 'Public sign-up must be disabled');

  const created = await server.auth.admin.createUser({ email: ordinaryEmail, password: testPassword, email_confirm: true });
  assert.equal(created.error, null, 'Trusted Auth Admin API creates the test user');
  ordinaryId = created.data.user.id;
  assert.equal((await ordinary.auth.signInWithPassword({ email: ordinaryEmail, password: testPassword })).error, null);
  assert.equal((await ordinary.from('subject').insert({ code: testCode, name: testCode })).error?.code, '42501', 'Ordinary user cannot write catalog over HTTP');
  assert.equal((await ordinary.rpc('get_admin_context')).error?.code, '42501', 'Ordinary user cannot get Admin context');

  const login = await admin.auth.signInWithPassword({ email, password });
  assert.equal(login.error, null, 'Provisioned Admin can sign in through Supabase Auth');
  adminUserId = login.data.user.id;
  const context = await admin.rpc('get_admin_context');
  assert.equal(context.error, null);
  assert.equal(context.data.email, email);
  assert.equal(context.data.is_admin, true);
  const oldToken = login.data.session.access_token;
  const inserted = await admin.from('subject').insert({ code: testCode, name: testCode }).select('id').single();
  assert.equal(inserted.error, null, 'Admin can write catalog through scoped column grants');
  subjectId = inserted.data.id;
  assert.equal((await admin.from('admin_account').select('*')).error?.code, '42501', 'Admin cannot read the raw account table');
  assert.equal((await admin.from('subject').update({ is_active: false }).eq('id', subjectId)).error, null);
  assert.equal((await admin.auth.signOut({ scope: 'global' })).error, null, 'Global sign-out is acknowledged');
  const revoked = createClient(url, publishable, {
    ...options, global: { headers: { Authorization: `Bearer ${oldToken}` } },
  });
  assert.equal((await revoked.from('subject').insert({ code: `${testCode}R`, name: `${testCode}R` })).error?.code, '42501', 'Old JWT cannot write after server-side session revocation');
  assert.equal((await revoked.rpc('get_admin_context')).error?.code, '42501', 'Signed-out JWT cannot restore Admin UI');

  const currentLogin = await admin.auth.signInWithPassword({ email, password });
  assert.equal(currentLogin.error, null);
  const otherLogin = await secondAdmin.auth.signInWithPassword({ email, password });
  assert.equal(otherLogin.error, null);
  assert((await admin.auth.updateUser({ password: newPassword })).error, 'Auth rejects missing current password');
  assert((await admin.auth.updateUser({ password: newPassword, current_password: 'incorrect-password' })).error, 'Auth rejects wrong current password');
  assert((await admin.auth.updateUser({ password: 'short', current_password: password })).error, 'Auth rejects weak password');
  assert.equal((await admin.rpc('get_admin_context')).error, null, 'Failed password changes keep current session authorized');

  const changed = await admin.auth.updateUser({ password: newPassword, current_password: password });
  assert.equal(changed.error, null, 'Current password is verified by Auth');
  changedPassword = true;
  for (const session of [currentLogin.data.session, otherLogin.data.session]) {
    const old = tokenClient(session.access_token);
    assert.equal((await old.rpc('get_admin_context')).error?.code, '42501', 'Password change immediately blocks every existing Admin session');
    assert.equal((await old.rpc('list_feedback')).error?.code, '42501');
    assert.equal((await old.from('subject').insert({ code: `${testCode}P`, name: testCode })).error?.code, '42501');
  }
  // A refresh may still be permitted by Auth; it must never restore application privileges.
  const refreshed = await secondAdmin.auth.refreshSession();
  if (!refreshed.error) assert.equal((await secondAdmin.rpc('get_admin_context')).error?.code, '42501');
  assert.equal((await admin.auth.signOut({ scope: 'global' })).error, null);
  const fresh = createClient(url, publishable, options);
  assert((await fresh.auth.signInWithPassword({ email, password })).error, 'Old password no longer signs in');
  assert.equal((await fresh.auth.signInWithPassword({ email, password: newPassword })).error, null, 'New password signs in');
  assert.equal((await fresh.rpc('get_admin_context')).error, null, 'A fresh login restores authorized Admin access');
  const restored = await fresh.auth.updateUser({ password, current_password: newPassword });
  assert.equal(restored.error, null);
  changedPassword = false;
  assert.equal((await fresh.auth.signOut({ scope: 'global' })).error, null);

  let limited = false;
  for (let attempt = 0; attempt < 35; attempt++) {
    const result = await ordinary.auth.signInWithPassword({ email: ordinaryEmail, password: 'incorrect-password' });
    if (result.error?.status === 429) { limited = true; break; }
  }
  assert(limited, 'Auth enforces the configured sign-in rate limit');
  console.log('Auth/Data API passed: Admin context, password verification, all-session invalidation, fresh login, sign-out and rate limiting.');
} finally {
  if (changedPassword) {
    const restored = await server.auth.admin.updateUserById(adminUserId, { password });
    assert.equal(restored.error, null, 'Restore local Admin password after an interrupted test');
  }
  if (subjectId) {
    const cleanup = await server.from('subject').delete().eq('id', subjectId);
    assert.equal(cleanup.error, null, 'Trusted cleanup removes only this test fixture');
  }
  for (const id of [ordinaryId, accidentalSignupId].filter(Boolean)) {
    const cleanup = await server.auth.admin.deleteUser(id);
    assert.equal(cleanup.error, null, 'Trusted cleanup removes only this test Auth user');
  }
}
