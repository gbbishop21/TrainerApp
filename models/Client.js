const { query } = require("../config/database");
const User = require("./User");

async function createClient({ name, email, username = "", password, trainerId, mustChangePassword = false }) {
  return User.createUser({
    name,
    email,
    username,
    password,
    mustChangePassword,
    role: "client",
    trainerId,
  });
}

async function listClientsForTrainer(
  trainerId,
  { search = "", limit = 20, offset = 0 } = {},
) {
  const searchPattern = `%${search}%`;
  const [rows] = await query(
    `SELECT id, username, name, email, role, trainer_id, created_at
     FROM users
     WHERE role = 'client' AND trainer_id = ?
       AND (name LIKE ? OR email LIKE ? OR username LIKE ?)
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [
      trainerId,
      searchPattern,
      searchPattern,
      searchPattern,
      Number(limit),
      Number(offset),
    ],
  );
  return rows;
}

async function findClientByIdForTrainer(clientId, trainerId) {
  const [rows] = await query(
    "SELECT id, username, name, email, role, trainer_id, created_at FROM users WHERE id = ? AND role = ? AND trainer_id = ? LIMIT 1",
    [clientId, "client", trainerId],
  );
  return rows[0] || null;
}

async function updateClientByIdForTrainer(clientId, trainerId, updates) {
  const fields = [];
  const values = [];

  if (updates.name) {
    fields.push("name = ?");
    values.push(updates.name);
  }

  if (updates.email) {
    fields.push("email = ?");
    values.push(updates.email);
  }
  if (updates.username) {
    fields.push("username = ?");
    values.push(updates.username);
  }

  if (fields.length === 0) {
    return null;
  }

  values.push(clientId, trainerId);
  const [result] = await query(
    `UPDATE users SET ${fields.join(", ")} WHERE id = ? AND role = 'client' AND trainer_id = ?`,
    values,
  );

  return result.affectedRows > 0;
}

async function deleteClientByIdForTrainer(clientId, trainerId) {
  const [result] = await query(
    "DELETE FROM users WHERE id = ? AND role = ? AND trainer_id = ?",
    [clientId, "client", trainerId],
  );

  return result.affectedRows > 0;
}

module.exports = {
  createClient,
  listClientsForTrainer,
  findClientByIdForTrainer,
  updateClientByIdForTrainer,
  deleteClientByIdForTrainer,
};
