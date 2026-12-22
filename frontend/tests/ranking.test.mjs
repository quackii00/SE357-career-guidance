import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { rank, seed, programKey, createAuth } = await server.ssrLoadModule(
  "/src/services/service.ts",
);
await server.close();

test("BR-02 to BR-10: ties, threshold, exact percentages and top five", () => {
  const db = seed();
  const results = rank(db, ["M0"], ["S0"]);
  assert.equal(results.length, 5);
  assert.equal(results[0].score, 100);
  for (const [i, current] of results.entries()) {
    assert(current.score >= 50);
    if (!i) continue;
    const prev = results[i - 1];
    assert(prev.score >= current.score);
    if (prev.score === current.score) {
      assert(prev.x.length >= current.x.length);
      if (prev.x.length === current.x.length)
        assert(prev.major.id < current.major.id);
    }
  }
  const scores = rank(db, ["M0", "M1"], ["S0", "S1"]);
  assert.equal(scores.find((r) => r.major.id === "7460108").score, 75);
});
test("BR-17: region and budget must match the same program", () => {
  const db = seed();
  db.majors = db.majors.slice(0, 1);
  const p = db.programs[0];
  db.programs = [
    { ...p, fee: "42" },
    { ...p, id: "other", school: "T1", fee: "10" },
  ];
  assert.deepEqual(rank(db, ["M0"], ["S0"], "Bắc", "20"), []);
  assert.equal(rank(db, ["M0"], ["S0"], "Bắc", "42")[0].programs.length, 1);
});
test("BR-07: apply filters before the top five cutoff", () => {
  const db = seed();
  const before = rank(db, ["M0"], ["S0"]);
  const ids = new Set(before.map((r) => r.major.id));
  for (const p of db.programs) p.fee = ids.has(p.major) ? "40" : "10";
  const after = rank(db, ["M0"], ["S0"], "", "20");
  assert(after.length > 0 && after.every((r) => !ids.has(r.major.id)));
});
test("BR-22: incomplete mappings cannot be recommended", () => {
  const db = seed();
  db.links = db.links.filter((l) => !l.criterion.startsWith("S"));
  assert.deepEqual(rank(db, ["M0"], ["S0"]), []);
});

test("FR-11: inclusive fee range excludes unknown tuition", () => {
  const db = seed();
  db.majors = db.majors.slice(0, 1);
  const find = () => rank(db, ["M0"], ["S0"], "", "20", "16");
  for (const [fee, count] of [
    ["", 0],
    ["15", 0],
    ["16", 1],
    ["20", 1],
    ["21", 0],
  ]) {
    db.programs[0].fee = fee;
    assert.equal(find().length, count);
  }
});
test("UC-14: admission program identity uses school, major, code and year", () => {
  const p = seed().programs[0];
  for (const field of ["school", "major", "id", "year"])
    assert.notEqual(
      programKey(p),
      programKey({ ...p, [field]: field === "year" ? "2027" : "other" }),
    );
  assert.equal(
    programKey(p),
    programKey({
      ...p,
      fee: "100",
      name: "Đổi tên",
      id: p.id.toLowerCase(),
      year: "02026",
    }),
  );
});
test("UC-11: propagate both SDK and network sign-out failures", async () => {
  const failure = new Error("offline");
  for (const signOut of [
    async () => ({ error: failure }),
    async () => {
      throw failure;
    },
  ]) {
    await assert.rejects(createAuth({ auth: { signOut } }).logout(), failure);
  }
  await createAuth({
    auth: { signOut: async () => ({ error: null }) },
  }).logout();
});
test("UC-20: incorrect current password does not revoke an existing admin session", async () => {
  let calls = 0;
  const api = createAuth({
    auth: {
      updateUser: async () => ({ error: new Error("incorrect") }),
      signOut: async () => {
        calls++;
        return { error: null };
      },
    },
    rpc: async () => ({
      data: {
        user_id: "admin-id",
        is_admin: true,
        email: "admin@example.test",
      },
      error: null,
    }),
  });
  assert.equal(
    await api.change("admin@example.test", "bad", "newPassword2026!"),
    false,
  );
  assert.equal(calls, 0);
});

test("UC-10: server context grants Admin without a metadata role", async () => {
  const api = createAuth({
    auth: { signInWithPassword: async () => ({ error: null }) },
    rpc: async (name) => {
      assert.equal(name, "get_admin_context");
      return {
        data: {
          user_id: "admin-id",
          email: "admin@example.test",
          is_admin: true,
        },
        error: null,
      };
    },
  });
  assert.equal(await api.login("admin@example.test", "test-password"), true);
  assert.equal(await api.current(), "admin@example.test");
});

test("UC-10: denied server context signs out even with a metadata role", async () => {
  let scope;
  const api = createAuth({
    auth: {
      signInWithPassword: async () => ({
        error: null,
        data: { user: { app_metadata: { role: "admin" } } },
      }),
      signOut: async (options) => {
        scope = options.scope;
        return { error: null };
      },
    },
    rpc: async () => ({ data: null, error: { code: "42501" } }),
  });
  assert.equal(await api.login("admin@example.test", "test-password"), false);
  assert.equal(scope, "global");
});

test("UC-20: sends current password without creating a new login session", async () => {
  let submitted;
  const api = createAuth({
    auth: {
      signInWithPassword: async () => {
        throw new Error("Must not re-login to change password");
      },
      updateUser: async (value) => {
        submitted = value;
        return { error: null };
      },
    },
    rpc: async () => ({
      data: {
        user_id: "admin-id",
        is_admin: true,
        email: "admin@example.test",
      },
      error: null,
    }),
  });
  assert.equal(
    await api.change("admin@example.test", "old-password", "newPassword2026!"),
    true,
  );
  assert.deepEqual(submitted, {
    password: "newPassword2026!",
    current_password: "old-password",
  });
});
