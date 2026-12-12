const test = require("node:test");
const assert = require("node:assert/strict");

const ProgressLog = require("../models/ProgressLog");
const controller = require("../controllers/clientController");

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

const originalCreate = ProgressLog.createProgressLog;
let saved = null;
test.beforeEach(() => {
  saved = null;
  ProgressLog.createProgressLog = async (log) => {
    saved = log;
    return { id: 1, ...log };
  };
});
test.after(() => {
  ProgressLog.createProgressLog = originalCreate;
});

async function post(body) {
  const res = response();
  let forwarded = null;
  await controller.createProgress({ user: { id: 7 }, body }, res, (error) => {
    forwarded = error;
  });
  return { res, forwarded };
}

const today = new Date().toISOString().slice(0, 10);

for (const [name, body] of [
  ["missing date", { weight_kg: 80 }],
  ["invalid date", { log_date: "not-a-date", weight_kg: 80 }],
  ["future date", { log_date: "2999-01-01", weight_kg: 80 }],
  ["negative weight", { log_date: today, weight_kg: -5 }],
  ["zero weight", { log_date: today, weight_kg: 0 }],
  ["body fat over 100%", { log_date: today, body_fat_pct: 140 }],
]) {
  test(`progress entry rejects ${name} with 400 instead of a server error`, async () => {
    const { res, forwarded } = await post(body);
    assert.equal(forwarded, null);
    assert.equal(res.statusCode, 400);
    assert.equal(saved, null);
  });
}

test("valid progress entry is saved with numeric values", async () => {
  const { res } = await post({ log_date: today, weight_kg: "80.5", body_fat_pct: "", notes: "Morning" });
  assert.equal(res.statusCode, 201);
  assert.equal(saved.weightKg, 80.5);
  assert.equal(saved.bodyFatPct, null);
});
