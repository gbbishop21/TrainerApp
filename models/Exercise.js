const { query } = require("../config/database");

async function listExercisesForTrainer(
  trainerId,
  { search = "", limit = 20, offset = 0 } = {},
) {
  const searchPattern = `%${search}%`;
  const [rows] = await query(
    `SELECT id, name, description, category, equipment, difficulty, created_by, created_at,
            (created_by = ?) AS is_custom
     FROM exercises
     WHERE (created_by IS NULL OR created_by = ?)
       AND (name LIKE ? OR description LIKE ? OR category LIKE ?)
     ORDER BY category ASC, name ASC
     LIMIT ? OFFSET ?`,
    [
      trainerId,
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

async function listExercisesForAdmin({ search = "", limit = 500, offset = 0 } = {}) {
  const searchPattern = `%${search}%`;
  const [rows] = await query(
    `SELECT e.id, e.name, e.description, e.category, e.equipment, e.difficulty, e.created_by, e.created_at,
            u.name AS creator_name,
            (SELECT COUNT(DISTINCT wpe.workout_program_id) FROM workout_program_exercises wpe WHERE wpe.exercise_id = e.id) AS program_count
     FROM exercises e
     LEFT JOIN users u ON u.id = e.created_by
     WHERE (e.name LIKE ? OR e.description LIKE ? OR e.category LIKE ?)
     ORDER BY e.created_by IS NOT NULL, e.category, e.name
     LIMIT ? OFFSET ?`,
    [searchPattern, searchPattern, searchPattern, Number(limit), Number(offset)],
  );
  return rows;
}

async function createExercise({
  name,
  description,
  category,
  equipment,
  difficulty,
  createdBy,
}) {
  const normalizedName = String(name).trim();
  if (!normalizedName) {
    throw new Error("Exercise name is required");
  }
  const [result] = await query(
    "INSERT INTO exercises (name, description, category, equipment, difficulty, created_by) VALUES (?, ?, ?, ?, ?, ?)",
    [normalizedName, description, category, equipment, difficulty, createdBy],
  );

  return {
    id: result.insertId,
    name: normalizedName,
    description,
    category,
    equipment,
    difficulty,
    created_by: createdBy,
  };
}

async function findExerciseByIdForTrainer(exerciseId, trainerId) {
  const [rows] = await query(
    "SELECT id, name, description, category, equipment, difficulty, created_by, created_at FROM exercises WHERE id = ? AND (created_by IS NULL OR created_by = ?) LIMIT 1",
    [exerciseId, trainerId],
  );
  return rows[0] || null;
}

async function updateExerciseByIdForTrainer(exerciseId, trainerId, updates) {
  const fields = [];
  const values = [];

  if (updates.name) {
    fields.push("name = ?");
    values.push(updates.name);
  }
  if (updates.description !== undefined) {
    fields.push("description = ?");
    values.push(updates.description);
  }
  if (updates.category !== undefined) {
    fields.push("category = ?");
    values.push(updates.category);
  }
  if (updates.equipment !== undefined) {
    fields.push("equipment = ?");
    values.push(updates.equipment);
  }
  if (updates.difficulty) {
    fields.push("difficulty = ?");
    values.push(updates.difficulty);
  }

  if (fields.length === 0) {
    return null;
  }

  values.push(exerciseId, trainerId);
  const [result] = await query(
    `UPDATE exercises SET ${fields.join(", ")} WHERE id = ? AND created_by = ?`,
    values,
  );

  return result.affectedRows > 0;
}

async function deleteExerciseByIdForTrainer(exerciseId, trainerId) {
  const [result] = await query(
    "DELETE FROM exercises WHERE id = ? AND created_by = ?",
    [exerciseId, trainerId],
  );

  return result.affectedRows > 0;
}

async function updateExerciseByAdmin(exerciseId, updates) {
  const fields = [];
  const values = [];

  if (updates.name) {
    fields.push("name = ?");
    values.push(updates.name);
  }
  if (updates.description !== undefined) {
    fields.push("description = ?");
    values.push(updates.description);
  }
  if (updates.category !== undefined) {
    fields.push("category = ?");
    values.push(updates.category);
  }
  if (updates.equipment !== undefined) {
    fields.push("equipment = ?");
    values.push(updates.equipment);
  }
  if (updates.difficulty) {
    fields.push("difficulty = ?");
    values.push(updates.difficulty);
  }
  if (updates.created_by !== undefined) {
    fields.push("created_by = ?");
    values.push(updates.created_by);
  }

  if (fields.length === 0) {
    return false;
  }

  values.push(exerciseId);
  const [result] = await query(
    `UPDATE exercises SET ${fields.join(", ")} WHERE id = ?`,
    values,
  );

  return result.affectedRows > 0;
}

async function deleteExerciseByAdmin(exerciseId) {
  const [result] = await query("DELETE FROM exercises WHERE id = ?", [
    exerciseId,
  ]);

  return result.affectedRows > 0;
}

module.exports = {
  listExercisesForTrainer,
  listExercisesForAdmin,
  createExercise,
  findExerciseByIdForTrainer,
  updateExerciseByIdForTrainer,
  deleteExerciseByIdForTrainer,
  updateExerciseByAdmin,
  deleteExerciseByAdmin,
};
