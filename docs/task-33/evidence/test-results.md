# Test Results — Task 33

- **Branch**: `feat/task-33-admin-data-api`
- **Base commit**: `534c95df8d6286963060ff9e6c18ebca9df51504`
- **Environment**: Windows, Docker Desktop, PostgreSQL 17 (pgTAP + pg_cron), Node.js v24.16.0

## Summary

| Suite | Command | PASS | FAIL | SKIP |
|---|---|---:|---:|---:|
| `supabase/tests/admin-auth.test.sql` | `node tests/run-db.mjs --skip-build` | 14 | 0 | 0 |
| `supabase/tests/admin-rpcs.test.sql` | `node tests/run-db.mjs --skip-build` | 16 | 0 | 0 |
| `supabase/tests/database.test.sql` | `node tests/run-db.mjs --skip-build` | 62 | 0 | 0 |
| `supabase/tests/public-consultation.test.sql` | `node tests/run-db.mjs --skip-build` | 85 | 0 | 0 |
| `frontend` TypeScript & Vite build | `npm run build` | 1 | 0 | 0 |
| `frontend/tests/ranking.test.mjs` | `npm test` | 11 | 0 | 0 |
| `frontend/tests/admin-api.test.mjs` | `node --test tests/admin-api.test.mjs` | 6 | 0 | 0 |
