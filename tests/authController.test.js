const test = require("node:test");
const assert = require("node:assert/strict");

const { hashPassword } = require("../utils/password");
const authController = require("../controllers/authController");
const User = require("../models/User");

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    cookies: {},
    headers: {},
    cookie(name, value, options) {
      this.cookies[name] = { value, options };
      return this;
    },
    clearCookie(name) {
      this.cookies[name] = { value: "", cleared: true };
      return this;
    },
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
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

function createRequest(body, ip = "127.0.0.1") {
  return { body, ip };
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
      password: "secret123",
      role: "trainer",
    }),
    response,
    () => {},
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /username is required/i);
});

test("register requires a trainer code for client accounts", async () => {
  const response = createResponse();

  await authController.register(
    createRequest({
      name: "Client One",
      email: "client@example.com",
      password: "secret123",
      role: "client",
    }),
    response,
    () => {},
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /trainer's code/i);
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
      password: "secret123",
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
        password: hashPassword("secret123"),
      };
    }
    return null;
  };

  const loginResponse = createResponse();
  await authController.login(
    createRequest({ email: "sign-in@example.com", password: "secret123" }),
    loginResponse,
    () => {},
  );

  assert.equal(loginResponse.statusCode, 200);
  assert.equal(loginResponse.body.data.user.username, "client-33");
});

test("login puts the token in an httpOnly cookie, not in the response body", async () => {
  User.findByEmail = async (email) => ({
    id: 44,
    username: "cookie-client",
    name: "Cookie Client",
    email,
    role: "client",
    is_admin: 0,
    is_active: 1,
    password: hashPassword("secret123"),
  });

  const response = createResponse();
  await authController.login(
    createRequest({ email: "cookie@example.com", password: "secret123" }, "10.0.0.1"),
    response,
    () => {},
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.token, undefined);
  const cookie = response.cookies.trainerapp_token;
  assert.ok(cookie?.value, "expected a sign-in cookie");
  assert.equal(cookie.options.httpOnly, true);
  assert.equal(cookie.options.sameSite, "strict");
});

test("login blocks an account after 10 failed attempts from one address", async () => {
  User.findByEmail = async (email) => ({
    id: 55,
    email,
    role: "client",
    is_active: 1,
    password: hashPassword("correct-password"),
  });
  const attempt = async (password) => {
    const response = createResponse();
    await authController.login(
      createRequest({ email: "limited@example.com", password }, "10.0.0.2"),
      response,
      () => {},
    );
    return response;
  };

  for (let i = 0; i < 10; i += 1) {
    assert.equal((await attempt("wrong-password")).statusCode, 401);
  }
  const blocked = await attempt("correct-password");
  assert.equal(blocked.statusCode, 429);
  assert.ok(Number(blocked.headers["Retry-After"]) > 0);
});

test("logout clears the sign-in cookie", () => {
  const response = createResponse();
  authController.logout({}, response);
  assert.equal(response.cookies.trainerapp_token.cleared, true);
  assert.equal(response.body.success, true);
});
