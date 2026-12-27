import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});

try {
  const { normalizeSupabaseError, AdminApiError } = await vite.ssrLoadModule(
    "/src/services/supabaseErrors.ts",
  );
  const { parseDatasetVersion, updateMajor, updateMajorSubject } =
    await vite.ssrLoadModule("/src/services/adminCatalogApi.ts");
  const { toHoChiMinhStartOfDay, toHoChiMinhNextDayStart, listFeedback } =
    await vite.ssrLoadModule("/src/services/adminDashboardApi.ts");

  test("normalizeSupabaseError maps SQLSTATE and HTTP codes per API Contract", () => {
    assert.equal(normalizeSupabaseError({ code: "23505" }).code, "DUPLICATE_CATALOG_KEY");
    assert.equal(
      normalizeSupabaseError({ code: "23505" }, { endpoint: "submit_feedback" }).code,
      "FEEDBACK_ALREADY_SUBMITTED",
    );
    assert.equal(normalizeSupabaseError({ code: "23503" }).code, "INVALID_REFERENCE");
    assert.equal(normalizeSupabaseError({ code: "23514" }).code, "INVALID_CATALOG_DATA");
    assert.equal(normalizeSupabaseError({ code: "22P02" }).code, "INVALID_INPUT");
    assert.equal(normalizeSupabaseError({ code: "42501" }).code, "FORBIDDEN");
    assert.equal(normalizeSupabaseError({ code: "PGRST116" }).code, "ROW_NOT_AVAILABLE");
    assert.equal(normalizeSupabaseError({ code: "PGRST301" }).code, "SESSION_EXPIRED");
    assert.equal(normalizeSupabaseError({ code: "PT409", message: "DATASET_CHANGED" }).code, "DATASET_CHANGED");
    assert.equal(normalizeSupabaseError({ code: "PT404", message: "NOT_FOUND" }).code, "NOT_FOUND");
    assert.equal(normalizeSupabaseError({ code: "PT400", message: "INVALID_FILTER" }).code, "INVALID_FILTER");
    assert.equal(normalizeSupabaseError({}, { httpStatus: 429 }).code, "RATE_LIMITED");
    assert.equal(normalizeSupabaseError({}, { httpStatus: 503 }).retryable, true);
  });

  test("parseDatasetVersion validates positive safe integers", () => {
    assert.equal(parseDatasetVersion(42), "42");
    assert.equal(parseDatasetVersion("100"), "100");
    assert.throws(() => parseDatasetVersion(0), AdminApiError);
    assert.throws(() => parseDatasetVersion(-5), AdminApiError);
    assert.throws(() => parseDatasetVersion("abc"), AdminApiError);
  });

  test("Ho Chi Minh date helpers convert inclusive/exclusive bounds", () => {
    assert.equal(toHoChiMinhStartOfDay("2026-12-01"), "2026-12-01T00:00:00+07:00");
    assert.equal(toHoChiMinhNextDayStart("2026-12-31"), "2027-01-01T00:00:00+07:00");
    assert.throws(() => toHoChiMinhStartOfDay("2026/12/01"), AdminApiError);
  });

  test("updateMajor throws ROW_NOT_AVAILABLE when PATCH returns empty array", async () => {
    const mockSb = {
      from: () => ({
        update: () => ({
          eq: () => ({
            select: async () => ({ data: [], error: null, status: 200 }),
          }),
        }),
      }),
    };
    await assert.rejects(
      () => updateMajor("11111111-1111-4111-8111-111111111111", { is_active: false }, mockSb),
      (err) => err instanceof AdminApiError && err.code === "ROW_NOT_AVAILABLE",
    );
  });

  test("updateMajorSubject filters by both major_id and subject_id", async () => {
    const eqCalls = [];
    const mockSb = {
      from: (table) => {
        if (table === "dataset_version") {
          return {
            select: () => ({
              order: () => ({
                limit: () => ({
                  single: async () => ({ data: { version: 10, updated_at: "2026-12-27T00:00:00Z" }, error: null, status: 200 }),
                }),
              }),
            }),
          };
        }
        return {
          update: () => ({
            eq: (col, val) => {
              eqCalls.push([col, val]);
              return {
                eq: (col2, val2) => {
                  eqCalls.push([col2, val2]);
                  return {
                    select: async () => ({
                      data: [{ major_id: "m1", subject_id: "s1", is_active: false }],
                      error: null,
                      status: 200,
                    }),
                  };
                },
              };
            },
          }),
        };
      },
    };
    const res = await updateMajorSubject("m1", "s1", { is_active: false }, mockSb);
    assert.deepEqual(eqCalls, [
      ["major_id", "m1"],
      ["subject_id", "s1"],
    ]);
    assert.equal(res.datasetVersion, "10");
  });

  test("listFeedback preserves false for p_is_helpful", async () => {
    let capturedArgs = null;
    const mockSb = {
      rpc: (_fn, args) => {
        capturedArgs = args;
        return {
          order: () => ({
            order: () => ({
              range: async () => ({ data: [], count: 0, error: null, status: 200 }),
            }),
          }),
        };
      },
    };
    await listFeedback({ isHelpful: false }, mockSb);
    assert.equal(capturedArgs.p_is_helpful, false);
  });
} finally {
  await vite.close();
}
