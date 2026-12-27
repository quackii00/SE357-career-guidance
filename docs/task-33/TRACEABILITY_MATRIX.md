# Traceability Matrix — Task 33

| UC | FR | API / RPC | Implementation File | Test Case ID | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|---|---|
| UC-12 | FR-16 | Data API `major` | `frontend/src/services/adminCatalogApi.ts` | `database.test.sql` (28-36, 41), `admin-api.test.mjs` | CRUD + soft-deactivate `is_active=false`, normalized code, version bump | PASS | DONE (API/DB) |
| UC-13 | FR-17 | Data API `university` | `frontend/src/services/adminCatalogApi.ts` | `database.test.sql` (RLS/grants) | CRUD + region filter + soft-deactivate | PASS | DONE (API/DB) |
| UC-14 | FR-18 | RPC `save_program` | `supabase/migrations/20261227000000_sre18_admin_rpcs.sql`, `adminCatalogApi.ts` | `admin-rpcs.test.sql` (1-2, 6-14) | Atomic program + admissions save, rollback on error, no direct write | PASS (11/11) | DONE (API/DB) |
| UC-15 | FR-19 | Data API `subject` | `frontend/src/services/adminCatalogApi.ts` | `database.test.sql` (38) | CRUD + unique normalized name | PASS | DONE (API/DB) |
| UC-16 | FR-20 | Data API `interest` | `frontend/src/services/adminCatalogApi.ts` | `database.test.sql` | CRUD + unique normalized name | PASS | DONE (API/DB) |
| UC-17 | FR-21 | Data API `major_subject`, `major_interest` | `frontend/src/services/adminCatalogApi.ts` | `database.test.sql` (37-40), `admin-api.test.mjs` | Composite key PATCH, server-managed `version`, no UPSERT | PASS | DONE (API/DB) |
| UC-18 | FR-22 | RPC `list_feedback` | `frontend/src/services/adminDashboardApi.ts` | `database.test.sql` (23, 26, 42-46), `admin-api.test.mjs` | Admin-only, 90-day cutoff, `[p_from, p_to)`, `is_helpful=false` preserved, no `session_id` | PASS | DONE (API/DB) |
| UC-19 | FR-23 | RPC `get_dashboard` | `supabase/migrations/20261227000000_sre18_admin_rpcs.sql`, `adminDashboardApi.ts` | `admin-rpcs.test.sql` (3-5, 15-16) | Snapshot catalog + feedback metrics, 0 denominator -> `null` | PASS (5/5) | DONE (API/DB) |
