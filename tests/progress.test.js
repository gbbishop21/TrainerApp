const test = require("node:test");
const assert = require("node:assert/strict");

const Client = require("../models/Client");
const PersonalRecord = require("../models/PersonalRecord");
const ProgressLog = require("../models/ProgressLog");
const controller = require("../controllers/progressController");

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
  findClientByIdForTrainer: Client.findClientByIdForTrainer,
  listSessionLiftsForClient: PersonalRecord.listSessionLiftsForClient,
  listForClient: PersonalRecord.listForClient,
  create: PersonalRecord.create,
  deleteForClient: PersonalRecord.deleteForClient,
  listProgressLogsForClient: ProgressLog.listProgressLogsForClient,
};

test.afterEach(() => {
  Client.findClientByIdForTrainer = original.findClientByIdForTrainer;
  Object.assign(PersonalRecord, {
    listSessionLiftsForClient: original.listSessionLiftsForClient,
    listForClient: original.listForClient,
    create: original.create,
    deleteForClient: original.deleteForClient,
  });
  ProgressLog.listProgressLogsForClient = original.listProgressLogsForClient;
});

const validRecord = { exercise_name: "Back squat", reps: 1, weight_kg: 140, record_date: "2026-10-20" };

test("trainer cannot see progress for a client who is not theirs", async () => {
  Client.findClientByIdForTrainer = async () => null;
  const res = response();

  await controller.trainerClientProgress({ params: { id: 7 }, user: { id: 2 } }, res, () => {});

  assert.equal(res.statusCode, 404);
});

test("trainer sees body stats and lifts for their own client", async () => {
  Client.findClientByIdForTrainer = async () => ({ id: 7, name: "Maya", username: "maya" });
  ProgressLog.listProgressLogsForClient = async () => [{ log_date: "2026-10-01", weight_kg: 70 }];
  PersonalRecord.listSessionLiftsForClient = async () => [{ id: 1, date: "2026-10-10", exercise_name: "Bench press", reps: "5", weight_kg: "60.00" }];
  const res = response();

  await controller.trainerClientProgress({ params: { id: 7 }, user: { id: 2 } }, res, () => {});

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.logs.length, 1);
  assert.deepEqual(
    res.body.data.lifts.map((lift) => [lift.date, lift.source, lift.reps, lift.weight_kg]),
    [["2026-10-10", "session", 5, 60]],
  );
});

for (const [label, changes, pattern] of [
  ["missing exercise", { exercise_name: "  " }, /exercise is required/i],
  ["zero reps", { reps: 0 }, /reps/i],
  ["fractional reps", { reps: 2.5 }, /reps/i],
  ["zero weight", { weight_kg: 0 }, /weight/i],
  ["future date", { record_date: "2099-01-01" }, /future/i],
  ["invalid date", { record_date: "20-10-2026" }, /valid date/i],
]) {
  test(`logging a PR rejects ${label}`, async () => {
    PersonalRecord.create = async () => assert.fail("should not save an invalid record");
    const res = response();

    await controller.createPersonalRecord({ user: { id: 3 }, body: { ...validRecord, ...changes } }, res, () => {});

    assert.equal(res.statusCode, 400);
    assert.match(res.body.message, pattern);
  });
}

test("logging a valid PR saves it for the signed-in client", async () => {
  let saved;
  PersonalRecord.create = async (record) => {
    saved = record;
    return { id: 9, ...record };
  };
  const res = response();

  await controller.createPersonalRecord({ user: { id: 3 }, body: { ...validRecord, exercise_name: " Back squat " } }, res, () => {});

  assert.equal(res.statusCode, 201);
  assert.equal(saved.clientId, 3);
  assert.equal(saved.exerciseName, "Back squat");
  assert.equal(saved.weightKg, 140);
});

test("client cannot delete another client's PR", async () => {
  PersonalRecord.deleteForClient = async () => false;
  const res = response();

  await controller.deletePersonalRecord({ params: { id: 5 }, user: { id: 3 } }, res, () => {});

  assert.equal(res.statusCode, 404);
});
