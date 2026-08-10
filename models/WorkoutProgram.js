const { query } = require("../config/database");

async function listProgramsForTrainer(
  trainerId,
  { search = "", limit = 20, offset = 0 } = {},
) {
  const searchPattern = `%${search}%`;
  const [rows] = await query(
    `SELECT id, trainer_id, title, description, is_active, created_at
     FROM workout_programs
     WHERE trainer_id = ?
       AND (title LIKE ? OR description LIKE ?)
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`,
    [trainerId, searchPattern, searchPattern, Number(limit), Number(offset)],
  );
  return rows;
}

async function createProgram({ trainerId, title, description, isActive = 1 }) {
  const [result] = await query(
    "INSERT INTO workout_programs (trainer_id, title, description, is_active) VALUES (?, ?, ?, ?)",
    [trainerId, title, description, isActive],
  );

  return {
    id: result.insertId,
    trainer_id: trainerId,
    title,
    description,
    is_active: isActive,
  };
}

async function findProgramByIdForTrainer(programId, trainerId) {
  const [rows] = await query(
    "SELECT id, trainer_id, title, description, is_active, created_at FROM workout_programs WHERE id = ? AND trainer_id = ? LIMIT 1",
    [programId, trainerId],
  );
  return rows[0] || null;
}

async function updateProgramByIdForTrainer(programId, trainerId, updates) {
  const fields = [];
  const values = [];

  if (updates.title) {
    fields.push("title = ?");
    values.push(updates.title);
  }
  if (updates.description !== undefined) {
    fields.push("description = ?");
    values.push(updates.description);
  }
  if (updates.is_active !== undefined) {
    fields.push("is_active = ?");
    values.push(updates.is_active);
  }

  if (fields.length === 0) {
    return null;
  }

  values.push(programId, trainerId);
  const [result] = await query(
    `UPDATE workout_programs SET ${fields.join(", ")} WHERE id = ? AND trainer_id = ?`,
    values,
  );

  return result.affectedRows > 0;
}

async function deleteProgramByIdForTrainer(programId, trainerId) {
  const [result] = await query(
    "DELETE FROM workout_programs WHERE id = ? AND trainer_id = ?",
    [programId, trainerId],
  );

  return result.affectedRows > 0;
}

module.exports = {
  listProgramsForTrainer,
  createProgram,
  findProgramByIdForTrainer,
  updateProgramByIdForTrainer,
  deleteProgramByIdForTrainer,
};
