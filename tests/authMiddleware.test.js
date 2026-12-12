const test = require("node:test");
const assert = require("node:assert/strict");

const User = require("../models/User");
const { signToken } = require("../utils/jwt");
const { readCookie } = require("../utils/authCookie");
const { authenticate } = require("../middleware/auth");

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

const originalFindById = User.findById;
test.beforeEach(() => {
  User.findById = async (id) => ({ id, name: "Tess", role: "trainer", is_active: 1 });
});
test.after(() => {
  User.findById = originalFindById;
});

async function run(overrides) {
  const req = { method: "GET", headers: {}, ...overrides };
  const res = response();
  let passed = false;
  await authenticate(req, res, () => {
    passed = true;
  });
  return { res, passed, req };
}

test("readCookie finds one cookie among several", () => {
  const req = { headers: { cookie: "theme=dark; trainerapp_token=abc.def; other=1" } };
  assert.equal(readCookie(req, "trainerapp_token"), "abc.def");
  assert.equal(readCookie(req, "missing"), null);
});

test("authenticate accepts the sign-in cookie", async () => {
  const token = signToken({ id: 5, role: "trainer" });
  const { passed, req } = await run({ headers: { cookie: `trainerapp_token=${token}` } });
  assert.equal(passed, true);
  assert.equal(req.user.id, 5);
});

test("authenticate still accepts a Bearer header for API tools", async () => {
  const token = signToken({ id: 6, role: "trainer" });
  const { passed } = await run({ headers: { authorization: `Bearer ${token}` } });
  assert.equal(passed, true);
});

test("authenticate rejects requests with no token", async () => {
  const { res, passed } = await run({});
  assert.equal(passed, false);
  assert.equal(res.statusCode, 401);
});

test("cookie sign-ins can't change data with a non-JSON request (CSRF guard)", async () => {
  const token = signToken({ id: 5, role: "trainer" });
  const { res, passed } = await run({
    method: "POST",
    headers: { cookie: `trainerapp_token=${token}`, "content-type": "application/x-www-form-urlencoded" },
  });
  assert.equal(passed, false);
  assert.equal(res.statusCode, 403);
});

test("cookie sign-ins can send JSON changes, including body-less DELETEs", async () => {
  const token = signToken({ id: 5, role: "trainer" });
  const { passed } = await run({
    method: "DELETE",
    headers: { cookie: `trainerapp_token=${token}`, "content-type": "application/json" },
  });
  assert.equal(passed, true);
});

test("deactivated accounts are rejected even with a valid token", async () => {
  User.findById = async (id) => ({ id, role: "client", is_active: 0 });
  const token = signToken({ id: 7, role: "client" });
  const { res, passed } = await run({ headers: { cookie: `trainerapp_token=${token}` } });
  assert.equal(passed, false);
  assert.equal(res.statusCode, 401);
});
