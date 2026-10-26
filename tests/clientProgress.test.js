const test = require("node:test");
const assert = require("node:assert/strict");

const ProgressLog = require("../models/ProgressLog");
const User = require("../models/User");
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

const original = {
  createProgressLog: ProgressLog.createProgressLog,
  updateGoalWeight: User.updateGoalWeight,
};

test.afterEach(() => {
  ProgressLog.createProgressLog = original.createProgressLog;
  User.updateGoalWeight = original.updateGoalWeight;
});

test("bodyweight check-in is saved for the signed-in client with rounded kg values", async () => {
  const saved = {};
  ProgressLog.createProgressLog = async (log) => {
    saved.log = log;
    return { id: 1, ...log };
  };
  User.updateGoalWeight = async (userId, goal) => {
    saved.goal = { userId, goal };
  };
  const res = response();

  await controller.createProgress(
    {
      user: { id: 9 },
      body: { log_date: "2026-10-20", weight_kg: 180 * 0.45359237, goal_weight_kg: 170 * 0.45359237, body_fat_pct: null },
    },
    res,
    (error) => assert.fail(error),
  );

  assert.equal(res.statusCode, 201);
  assert.equal(saved.log.clientId, 9);
  assert.equal(saved.log.weightKg, 81.65);
  assert.equal(saved.log.bodyFatPct, null);
  assert.deepEqual(saved.goal, { userId: 9, goal: 77.11 });
});

test("invalid bodyweight is rejected before anything is saved", async () => {
  ProgressLog.createProgressLog = async () => assert.fail("should not save");
  User.updateGoalWeight = async () => assert.fail("should not save");

  for (const body of [
    { log_date: "2026-10-20", weight_kg: "abc" },
    { log_date: "2026-10-20", weight_kg: 0 },
    { log_date: "2026-10-20", weight_kg: 1200 },
    { log_date: "2026-10-20", weight_kg: 80, goal_weight_kg: -5 },
    { log_date: "not-a-date", weight_kg: 80 },
    { log_date: "2026-10-20" },
  ]) {
    const res = response();
    await controller.createProgress({ user: { id: 9 }, body }, res, (error) => assert.fail(error));
    assert.equal(res.statusCode, 400, JSON.stringify(body));
  }
});
