const { query } = require("../config/database");

async function createClient({ name, email, password, trainerId }) {
  const [result] = await query(
    "INSERT INTO users (name, email, password, role, trainer_id) VALUES (?, ?, ?, ?, ?)",
    [name, email, password, "client", trainerId],
  );

  return {
    id: result.insertId,
    name,
    email,
    role: "client",
    trainer_id: trainerId,
  };
}

async function listClientsForTrainer(
  trainerId,
  { search = "", limit = 20, offset = 0 } = {},
) {
  const searchPattern = `%${search}%`;
  const [rows] = await query(
    `SELECT id, name, email, role, trainer_id, created_at
     FROM users
     WHERE role = 'client' AND trainer_id = ?
       AND (name LIKE ? OR email LIKE ?)
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [trainerId, searchPattern, searchPattern, Number(limit), Number(offset)],
  );
  return rows;
}

async function findClientByIdForTrainer(clientId, trainerId) {
  const [rows] = await query(
    "SELECT id, name, email, role, trainer_id, created_at FROM users WHERE id = ? AND role = ? AND trainer_id = ? LIMIT 1",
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
