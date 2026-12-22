import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const image = 'se357-task28-db-test';
const container = `se357-db-test-${randomUUID()}`;

function docker(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, { cwd: root, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', data => { stdout += data; });
    child.stderr.on('data', data => { stderr += data; });
    child.on('error', reject);
    child.on('close', code => {
      if (code === 0) resolve(stdout);
      else reject(new Error(`docker ${args[0]} failed (${code})\n${stderr}\n${stdout}`));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

const sql = query => docker([
  'exec', '-i', container, 'psql', '-X', '-U', 'postgres', '-d', 'postgres',
  '-v', 'ON_ERROR_STOP=1', '-qAt',
], query);

let started = false;
try {
  if (!process.argv.includes('--skip-build')) {
    console.log('Building PostgreSQL 17 test image...');
    await docker(['build', '-t', image, '-f', 'supabase/tests/Dockerfile', 'supabase/tests']);
  }
  await docker([
    'run', '--rm', '--detach', '--network', 'none', '--name', container,
    '--label', 'se357.database-test=true', '--env', 'POSTGRES_HOST_AUTH_METHOD=trust', image,
  ]);
  started = true;
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      // Wait for the final TCP server, not the temporary initdb socket server.
      await docker(['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']);
      ready = true;
      break;
    } catch {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  assert(ready, 'PostgreSQL did not become ready');
  await sql(await readFile(new URL('./bootstrap.sql', import.meta.url), 'utf8'));
  const migrationDirectory = new URL('../migrations/', import.meta.url);
  const migrations = (await readdir(migrationDirectory)).filter(name => name.endsWith('.sql')).sort();
  for (const migration of migrations) {
    await sql(await readFile(new URL(migration, migrationDirectory), 'utf8'));
    console.log(`Applied ${migration}`);
  }
  const seed = await readFile(new URL('../seed.sql', import.meta.url), 'utf8');
  await sql(seed);
  const snapshotQuery = `select json_build_object(
    'majors', (select count(*) from public.major where code like 'DEMO%'),
    'universities', (select count(*) from public.university where code like 'DEMO%'),
    'programs', (select count(*) from public.program),
    'admissions', (select count(*) from public.admission_info),
    'subject_links', (select count(*) from public.major_subject),
    'interest_links', (select count(*) from public.major_interest),
    'version', (select max(version) from public.dataset_version)
  );`;
  const first = JSON.parse(await sql(snapshotQuery));
  assert.equal(first.majors, 20);
  assert.equal(first.universities, 3);
  assert.equal(first.programs, 20);
  assert.equal(first.admissions, 20);
  assert.equal(first.subject_links, 40);
  assert.equal(first.interest_links, 36);
  await sql(seed);
  assert.deepEqual(JSON.parse(await sql(snapshotQuery)), first, 'Seed must be idempotent, including version');
  console.log('Seed: 20 demo majors, 3 universities, 20 programs; second run made no changes.');
  for (const test of (await readdir(new URL('./', import.meta.url))).filter(name => name.endsWith('.test.sql')).sort()) {
    const output = await sql(await readFile(new URL(test, import.meta.url), 'utf8'));
    process.stdout.write(output);
    assert(!/^not ok\b/m.test(output), `${test}: database assertion failed`);
    assert(/^1\.\.\d+/m.test(output), `${test}: missing pgTAP plan`);
  }
  const beforeRace = Number((await sql('select max(version) from public.dataset_version;')).trim());
  const concurrentInsert = code => sql(`begin;
    insert into public.major(code,name,description,careers,source_url,checked_at)
    values('${code}','Concurrent fixture','Test description','Test careers','https://example.org/test',current_date);
    select pg_sleep(0.2);
    commit;`);
  await Promise.all([concurrentInsert('T28_RACE_A'), concurrentInsert('T28_RACE_B')]);
  const afterRace = Number((await sql('select max(version) from public.dataset_version;')).trim());
  assert.equal(afterRace, beforeRace + 2, 'Concurrent commits must have distinct increasing versions');
  console.log('Concurrent catalog writes received distinct increasing versions.');
  console.log('Fresh migration replay, seed idempotency and database tests passed.');
} finally {
  if (started) await docker(['rm', '--force', '--volumes', container]);
}
