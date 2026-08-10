const { query } = require("../config/database");

const memoryUsers = [];
let nextId = 1;

function toUserRecord(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    trainer_id: user.trainer_id ?? null,
    password: user.password,
  };
}

async function createUser({ name, email, password, role, trainerId = null }) {
  try {
    const [result] = await query(
      "INSERT INTO users (name, email, password, role, trainer_id) VALUES (?, ?, ?, ?, ?)",
      [name, email, password, role, trainerId],
    );

    return {
      id: result.insertId,
      name,
      email,
      role,
      trainer_id: trainerId,
    };
  } catch (error) {
    const user = {
      id: nextId++,
      name,
      email,
      password,
      role,
      trainer_id: trainerId,
    };

    memoryUsers.push(user);
    return toUserRecord(user);
  }
}

async function findByEmail(email) {
  try {
    const [rows] = await query("SELECT * FROM users WHERE email = ? LIMIT 1", [
      email,
    ]);
    return rows[0] || null;
  } catch (error) {
    return memoryUsers.find((user) => user.email === email) || null;
  }
}

async function findById(id) {
  try {
    const [rows] = await query("SELECT * FROM users WHERE id = ? LIMIT 1", [
      id,
    ]);
    return rows[0] || null;
  } catch (error) {
    return memoryUsers.find((user) => user.id === Number(id)) || null;
  }
}

module.exports = {
  createUser,
  findByEmail,
  findById,
};
