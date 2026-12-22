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
const suffix = randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase();
const testCode = `T28_HTTP_${suffix}`;
const ordinaryEmail = `task28-${suffix.toLowerCase()}@example.test`;
const testPassword = randomUUID() + 'aA!';
let ordinaryId;
let accidentalSignupId;
let subjectId;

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

  const login = await admin.auth.signInWithPassword({ email, password });
  assert.equal(login.error, null, 'Provisioned Admin can sign in through Supabase Auth');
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
  console.log('Local Auth/Data API passed: provisioning, sign-in, anon/user/Admin access and old-token rejection.');
} finally {
  if (subjectId) {
    const cleanup = await server.from('subject').delete().eq('id', subjectId);
    assert.equal(cleanup.error, null, 'Trusted cleanup removes only this test fixture');
  }
  for (const id of [ordinaryId, accidentalSignupId].filter(Boolean)) {
    const cleanup = await server.auth.admin.deleteUser(id);
    assert.equal(cleanup.error, null, 'Trusted cleanup removes only this test Auth user');
  }
}
