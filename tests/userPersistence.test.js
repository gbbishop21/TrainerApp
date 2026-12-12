const test = require("node:test");
const assert = require("node:assert/strict");

process.env.DB_HOST = process.env.DB_HOST || "db";
process.env.DB_PORT = process.env.DB_PORT || "3306";
process.env.DB_USER = process.env.DB_USER || "trainer_app";
process.env.DB_PASSWORD = process.env.DB_PASSWORD || "trainer_app_password";
process.env.DB_NAME = process.env.DB_NAME || "trainer_management";

const User = require("../models/User");
const { query, close } = require("../config/database");

function makeEmail() {
  return `persist-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
}

// Needs a real MySQL (e.g. inside `docker compose`); skipped when none is reachable.
async function databaseAvailable() {
  try {
    await query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

test("createUser rejects duplicate inserts instead of silently falling back to memory", async (t) => {
  if (!(await databaseAvailable())) {
    t.skip("no database reachable at DB_HOST");
    return;
  }
  const email = makeEmail();

  const firstUser = await User.createUser({
    name: "Persistence Test",
    email,
    password: "hashed-password",
    role: "client",
  });

  assert.ok(firstUser.id, "expected the first user to be created");

  await assert.rejects(
    User.createUser({
      name: "Persistence Test Duplicate",
      email,
      password: "hashed-password",
      role: "client",
    }),
    /duplicate|already exists|ER_DUP_ENTRY|UNIQUE/i,
  );

  await query("DELETE FROM users WHERE email = ?", [email]);
});

test.after(async () => {
  await close();
});
