import assert from 'node:assert/strict';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer, request as httpRequest } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const prefix = `se357-auth-test-${randomUUID()}`;
const network = `${prefix}-net`;
const database = `${prefix}-db`;
const containers = [];
const signingSecret = randomBytes(48).toString('base64url');
const password = randomBytes(24).toString('base64url') + 'aA!';
const authImage = 'supabase/gotrue:v2.200.0@sha256:d802683e59043f37d2e08be01cdbdc496f0003d971b0baff6963060180cc601e';
const restImage = 'supabase/postgrest:v17.2-middleware@sha256:ff03b44fce647cd8e93e5a8bb9e5ee83eea1566e63871570fef9f346bd0a25f6';

function command(program, args, input, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { cwd: root, env, stdio: ['pipe', 'pipe', 'pipe'] });
    let output = '';
    let errorOutput = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { errorOutput += data; });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve(output) : reject(new Error(
      `${program} failed (${code}): ${errorOutput.replace(/eyJ[\w.-]+/g, '[redacted]')}\n${output.replace(/eyJ[\w.-]+/g, '[redacted]')}`,
    )));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}
const docker = (args, input) => command('docker', args, input);
const sql = input => docker(['exec', '-i', database, 'psql', '-X', '-qAt', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], input);

// Standard HS256 test credentials for the isolated Auth/PostgREST services.
function credential(role) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({ role, iss: 'supabase', iat: now, exp: now + 3600 })).toString('base64url');
  const signature = createHmac('sha256', signingSecret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

async function waitFor(check, description) {
  for (let attempt = 0; attempt < 90; attempt++) {
    try { if (await check()) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`${description} did not become ready`);
}

let authPort;
let restPort;
const gateway = createServer((incoming, outgoing) => {
  const isAuth = incoming.url.startsWith('/auth/v1/');
  const port = isAuth ? authPort : restPort;
  if (!port) { outgoing.writeHead(503).end(); return; }
  const upstream = httpRequest({
    host: '127.0.0.1', port, method: incoming.method,
    path: incoming.url.replace(isAuth ? /^\/auth\/v1/ : /^\/rest\/v1/, ''),
    headers: { ...incoming.headers, 'x-forwarded-for': incoming.socket.remoteAddress },
  }, response => {
    outgoing.writeHead(response.statusCode, response.headers);
    response.pipe(outgoing);
  });
  upstream.on('error', () => outgoing.writeHead(502).end());
  incoming.pipe(upstream);
});
await new Promise(resolve => gateway.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${gateway.address().port}`;
let networkCreated = false;

try {
  await docker(['build', '-t', 'se357-task28-db-test', '-f', 'tests/Dockerfile', 'tests']);
  await docker(['network', 'create', network]);
  networkCreated = true;
  await docker(['run', '--rm', '-d', '--network', network, '--network-alias', 'db', '--name', database,
    '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', 'se357-task28-db-test']);
  containers.push(database);
  await waitFor(async () => {
    await docker(['exec', database, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']);
    return true;
  }, 'PostgreSQL');
  await sql(`create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create role authenticator login noinherit;
    create role supabase_auth_admin login;
    grant anon, authenticated, service_role to authenticator;
    create schema auth;
    create schema extensions;
    grant usage on schema public, auth, extensions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to service_role;
    create function auth.jwt() returns jsonb language sql stable as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
    $$;
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(auth.jwt()->>'sub', '')::uuid
    $$;`);

  const auth = `${prefix}-auth`;
  const authEnv = {
    GOTRUE_API_HOST: '0.0.0.0', GOTRUE_API_PORT: '9999',
    API_EXTERNAL_URL: `${url}/auth/v1`, GOTRUE_SITE_URL: url,
    GOTRUE_DB_DRIVER: 'postgres', GOTRUE_DB_DATABASE_URL: 'postgres://postgres@db:5432/postgres?search_path=auth',
    GOTRUE_DISABLE_SIGNUP: 'true', GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true',
    GOTRUE_MAILER_AUTOCONFIRM: 'true', GOTRUE_JWT_SECRET: signingSecret,
    GOTRUE_JWT_EXP: '3600', GOTRUE_JWT_AUD: 'authenticated',
    GOTRUE_JWT_ADMIN_ROLES: 'service_role', GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
    GOTRUE_PASSWORD_MIN_LENGTH: '12',
    GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_CURRENT_PASSWORD: 'true',
    GOTRUE_RATE_LIMIT_HEADER: 'X-Forwarded-For',
  };
  await docker(['run', '--rm', '-d', '--network', network, '--name', auth,
    '-p', '127.0.0.1::9999', ...Object.entries(authEnv).flatMap(([key, value]) => ['-e', `${key}=${value}`]), authImage]);
  containers.push(auth);
  authPort = Number((await docker(['port', auth, '9999/tcp'])).trim().split(':').at(-1));
  await waitFor(async () => (await fetch(`${url}/auth/v1/health`)).ok, 'Supabase Auth');
  console.log('Supabase Auth initialized its real schema.');

  const migrationDirectory = new URL('../migrations/', import.meta.url);
  for (const migration of (await readdir(migrationDirectory)).filter(name => name.endsWith('.sql')).sort()) {
    await sql(await readFile(new URL(migration, migrationDirectory), 'utf8'));
  }
  await sql(await readFile(new URL('../seed.sql', import.meta.url), 'utf8'));
  for (const test of (await readdir(new URL('./', import.meta.url))).filter(name => name.endsWith('.test.sql')).sort()) {
    const databaseOutput = await sql(await readFile(new URL(test, import.meta.url), 'utf8'));
    assert(!/^not ok\b/m.test(databaseOutput), databaseOutput);
  }
  console.log('Database pgTAP passed against the real Auth schema.');

  const rest = `${prefix}-rest`;
  const restEnv = {
    PGRST_DB_URI: 'postgres://authenticator@db:5432/postgres',
    PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: signingSecret,
  };
  await docker(['run', '--rm', '-d', '--network', network, '--name', rest,
    '-p', '127.0.0.1::3000', ...Object.entries(restEnv).flatMap(([key, value]) => ['-e', `${key}=${value}`]), restImage]);
  containers.push(rest);
  restPort = Number((await docker(['port', rest, '3000/tcp'])).trim().split(':').at(-1));
  const env = {
    ...process.env, SUPABASE_URL: url, SUPABASE_SECRET_KEY: credential('service_role'),
    SUPABASE_PUBLISHABLE_KEY: credential('anon'), SUPABASE_ADMIN_EMAIL: 'admin@example.test',
    SUPABASE_ADMIN_PASSWORD: password, SUPABASE_ADMIN_USER_ID: '',
  };
  await waitFor(async () => (await fetch(`${url}/rest/v1/subject?select=id&limit=1`, {
    headers: { Authorization: `Bearer ${env.SUPABASE_PUBLISHABLE_KEY}` },
  })).ok, 'PostgREST');
  const provisioned = await command(process.execPath, ['scripts/create-admin.mjs'], undefined, env);
  const adminId = provisioned.match(/[0-9a-f-]{36}/)?.[0];
  assert(adminId, 'Provisioning did not return an Admin user ID');
  await command(process.execPath, ['scripts/create-admin.mjs'], undefined, { ...env, SUPABASE_ADMIN_USER_ID: adminId });
  console.log('Admin provisioning and reusing an existing Auth user passed.');
  process.stdout.write(await command(process.execPath, ['tests/auth-api.mjs'], undefined, env));
} finally {
  await new Promise(resolve => gateway.close(resolve));
  for (const container of containers.reverse()) await docker(['rm', '--force', '--volumes', container]);
  if (networkCreated) await docker(['network', 'rm', network]);
}
