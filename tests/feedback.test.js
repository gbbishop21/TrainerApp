const test = require("node:test");
const assert = require("node:assert/strict");

const Assignment = require("../models/Assignment");
const Feedback = require("../models/Feedback");
const controller = require("../controllers/feedbackController");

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
  findAssignmentForClient: Assignment.findAssignmentForClient,
  findAssignmentForTrainer: Assignment.findAssignmentForTrainer,
  listForAssignment: Feedback.listForAssignment,
  create: Feedback.create,
  markReadForAssignment: Feedback.markReadForAssignment,
};

test.afterEach(() => {
  Object.assign(Assignment, {
    findAssignmentForClient: original.findAssignmentForClient,
    findAssignmentForTrainer: original.findAssignmentForTrainer,
  });
  Object.assign(Feedback, {
    listForAssignment: original.listForAssignment,
    create: original.create,
    markReadForAssignment: original.markReadForAssignment,
  });
});

test("client cannot post to another client's assignment", async () => {
  Assignment.findAssignmentForClient = async () => null;
  const res = response();

  await controller.postClientFeedback(
    { params: { id: 99 }, user: { id: 2 }, body: { message: "Hello" } },
    res,
    () => {},
  );

  assert.equal(res.statusCode, 404);
  assert.match(res.body.message, /assignment not found/i);
});

test("empty feedback message is rejected", async () => {
  Assignment.findAssignmentForClient = async () => ({ id: 99 });
  const res = response();

  await controller.postClientFeedback(
    { params: { id: 99 }, user: { id: 2 }, body: { message: "   " } },
    res,
    () => {},
  );

  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /message is required/i);
});

test("trainer cannot read another trainer's client's feedback", async () => {
  Assignment.findAssignmentForTrainer = async () => null;
  const res = response();

  await controller.getTrainerFeedback(
    { params: { id: 99 }, user: { id: 3 } },
    res,
    () => {},
  );

  assert.equal(res.statusCode, 404);
  assert.match(res.body.message, /assignment not found/i);
});
