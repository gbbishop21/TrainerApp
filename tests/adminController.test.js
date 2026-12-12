const test = require("node:test");
const assert = require("node:assert/strict");

const User = require("../models/User");
const Client = require("../models/Client");
const admin = require("../controllers/adminController");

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
  findById: User.findById,
  deleteUserById: User.deleteUserById,
  updateUserById: User.updateUserById,
  listClientsForTrainer: Client.listClientsForTrainer,
};
test.afterEach(() => {
  Object.assign(User, {
    findById: original.findById,
    deleteUserById: original.deleteUserById,
    updateUserById: original.updateUserById,
  });
  Client.listClientsForTrainer = original.listClientsForTrainer;
});

const neverCalled = async () => assert.fail("should not change the database");

test("admins can't delete their own account", async () => {
  User.findById = async (id) => ({ id: Number(id), role: "admin", is_active: 1 });
  User.deleteUserById = neverCalled;
  const res = response();

  await admin.deleteUser({ params: { id: 1 }, user: { id: 1 } }, res);

  assert.equal(res.statusCode, 400);
});

test("a trainer with clients can't be deleted", async () => {
  User.findById = async (id) => ({ id: Number(id), role: "trainer", is_active: 1 });
  Client.listClientsForTrainer = async () => [{ id: 9 }];
  User.deleteUserById = neverCalled;
  const res = response();

  await admin.deleteUser({ params: { id: 4 }, user: { id: 1 } }, res);

  assert.equal(res.statusCode, 409);
});

test("admins can't demote or deactivate themselves", async () => {
  User.findById = async (id) => ({ id: Number(id), role: "admin", is_active: 1, username: "root" });
  User.updateUserById = neverCalled;

  for (const body of [{ role: "client" }, { is_active: false }]) {
    const res = response();
    await admin.updateUser({ params: { id: 1 }, user: { id: 1 }, body }, res);
    assert.equal(res.statusCode, 400);
  }
});

test("creating a user requires a password of at least 8 characters", async () => {
  const res = response();
  await admin.createUser({ body: { name: "A", email: "a@example.com", password: "short" } }, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /at least 8/);
});
