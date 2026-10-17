const test = require("node:test");
const assert = require("node:assert/strict");

const { hashPassword } = require("../utils/password");
const authController = require("../controllers/authController");
const User = require("../models/User");

function createResponse() {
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

function createRequest(body) {
  return { body };
}

const originalMethods = {
  findByEmail: User.findByEmail,
  findByUsername: User.findByUsername,
  createUser: User.createUser,
};

test.afterEach(() => {
  User.findByEmail = originalMethods.findByEmail;
  User.findByUsername = originalMethods.findByUsername;
  User.createUser = originalMethods.createUser;
});

test("register requires a username for trainer accounts", async () => {
  const response = createResponse();

  await authController.register(
    createRequest({
      name: "Trainer One",
      email: "trainer@example.com",
      password: "secret",
      role: "trainer",
    }),
    response,
    () => {},
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /username is required/i);
});

test("register requires a trainer username for client accounts", async () => {
  const response = createResponse();

  await authController.register(
    createRequest({
      name: "Client One",
      email: "client@example.com",
      password: "secret",
      role: "client",
    }),
    response,
    () => {},
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /trainer username is required/i);
});

test("register links a client to the named trainer and login returns username", async () => {
  User.findByEmail = async (email) => {
    if (email === "trainer@example.com") {
      return { id: 11, username: "coach-11", role: "trainer" };
    }
    return null;
  };

  User.findByUsername = async (username) => {
    if (username === "coach-11") {
      return { id: 11, username: "coach-11", role: "trainer" };
    }
    return null;
  };

  User.createUser = async (payload) => ({
    id: 22,
    username: payload.username || "client-22",
    name: payload.name,
    email: payload.email,
    role: payload.role,
    trainer_id: payload.trainerId,
    password: payload.password,
    is_admin: false,
    is_active: true,
  });

  const registerResponse = createResponse();
  await authController.register(
    createRequest({
      name: "Client One",
      email: "client@example.com",
      password: "secret",
      role: "client",
      trainer_username: "coach-11",
    }),
    registerResponse,
    () => {},
  );

  assert.equal(registerResponse.statusCode, 201);
  assert.equal(registerResponse.body.data.user.trainer_id, 11);

  User.findByEmail = async (email) => {
    if (email === "sign-in@example.com") {
      return {
        id: 33,
        username: "client-33",
        name: "Client Sign In",
        email,
        role: "client",
        trainer_id: 11,
        is_admin: 0,
        is_active: 1,
        password: hashPassword("secret"),
      };
    }
    return null;
  };

  const loginResponse = createResponse();
  await authController.login(
    createRequest({ email: "sign-in@example.com", password: "secret" }),
    loginResponse,
    () => {},
  );

  assert.equal(loginResponse.statusCode, 200);
  assert.equal(loginResponse.body.data.user.username, "client-33");
});