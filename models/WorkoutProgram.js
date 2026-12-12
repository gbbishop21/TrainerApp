const { query } = require("../config/database");

async function listProgramsForTrainer(
  trainerId,
  { search = "", limit = 20, offset = 0 } = {},
) {
  const searchPattern = `%${search}%`;
  const [rows] = await query(
    `SELECT wp.id, wp.trainer_id, wp.title, wp.description, wp.is_active, wp.is_shared, wp.created_at,
            wp.copied_from_trainer_id, source.name AS copied_from_trainer_name,
            (SELECT COUNT(*) FROM program_workouts pw WHERE pw.workout_program_id = wp.id) AS workout_count,
            (SELECT COUNT(*) FROM workout_program_exercises wpe WHERE wpe.workout_program_id = wp.id) AS exercise_count,
            (SELECT COUNT(*) FROM client_workout_assignments cwa WHERE cwa.workout_program_id = wp.id) AS assignment_count,
            (SELECT COUNT(*) FROM workout_programs c WHERE c.copied_from_program_id = wp.id) AS copy_count
     FROM workout_programs wp
     LEFT JOIN users source ON source.id = wp.copied_from_trainer_id
     WHERE wp.trainer_id = ?
       AND (wp.title LIKE ? OR wp.description LIKE ?)
     ORDER BY wp.created_at DESC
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

async function createPlanWithExercises({
  trainerId,
  title,
  description,
  clientId = null,
  dueDate = null,
  status = "assigned",
  notes = null,
  exercises = [],
}) {
  const program = await createProgram({
    trainerId,
    title,
    description,
    isActive: true,
  });
  if (clientId) {
    const Assignment = require("./Assignment");
    await Assignment.assignProgramToClient({
      clientId,
      workoutProgramId: program.id,
      assignedBy: trainerId,
      dueDate,
      status,
      notes,
    });
  }

  if (exercises.length) {
    const WorkoutProgramExercise = require("./WorkoutProgramExercise");
    for (const exercise of exercises) {
      await WorkoutProgramExercise.addExerciseToProgram({
        workoutProgramId: program.id,
        exerciseId: exercise.exercise_id,
        orderIndex: exercise.order_index || null,
        sets: exercise.sets || 3,
        reps: exercise.reps || "10",
        durationMinutes: exercise.duration_minutes || null,
        restSeconds: exercise.rest_seconds || null,
        notes: exercise.notes || null,
      });
    }
  }

  return program;
}

async function listProgramsForAdmin({
  search = "",
  limit = 200,
  offset = 0,
} = {}) {
  const searchPattern = `%${search}%`;
  const [rows] = await query(
    `SELECT wp.id, wp.trainer_id, wp.title, wp.description, wp.is_active, wp.is_shared, wp.created_at,
            u.name AS trainer_name,
            (SELECT COUNT(*) FROM program_workouts pw WHERE pw.workout_program_id = wp.id) AS workout_count,
            (SELECT COUNT(*) FROM workout_program_exercises wpe WHERE wpe.workout_program_id = wp.id) AS exercise_count,
            (SELECT COUNT(*) FROM client_workout_assignments cwa WHERE cwa.workout_program_id = wp.id) AS assignment_count,
            (SELECT COUNT(*) FROM workout_sessions ws
               JOIN client_workout_assignments cwa ON cwa.id = ws.assignment_id
              WHERE cwa.workout_program_id = wp.id) AS session_count
     FROM workout_programs wp
     LEFT JOIN users u ON u.id = wp.trainer_id
     WHERE wp.title LIKE ? OR wp.description LIKE ?
     ORDER BY wp.created_at DESC
     LIMIT ? OFFSET ?`,
    [searchPattern, searchPattern, Number(limit), Number(offset)],
  );
  return rows;
}

async function findProgramById(programId) {
  const [rows] = await query(
    `SELECT wp.id, wp.trainer_id, wp.title, wp.description, wp.is_active, wp.created_at, u.name AS trainer_name
     FROM workout_programs wp
     LEFT JOIN users u ON u.id = wp.trainer_id
     WHERE wp.id = ? LIMIT 1`,
    [programId],
  );
  return rows[0] || null;
}

async function findProgramByIdForTrainer(programId, trainerId) {
  const [rows] = await query(
    "SELECT id, trainer_id, title, description, is_active, is_shared, copied_from_trainer_id, created_at FROM workout_programs WHERE id = ? AND trainer_id = ? LIMIT 1",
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

async function updateProgramByAdmin(programId, updates) {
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
    values.push(updates.is_active ? 1 : 0);
  }
  if (updates.trainer_id !== undefined) {
    fields.push("trainer_id = ?");
    values.push(updates.trainer_id);
  }

  if (fields.length === 0) {
    return false;
  }

  values.push(programId);
  const [result] = await query(
    `UPDATE workout_programs SET ${fields.join(", ")} WHERE id = ?`,
    values,
  );

  return result.affectedRows > 0;
}

async function deleteProgramByAdmin(programId) {
  const [result] = await query("DELETE FROM workout_programs WHERE id = ?", [
    programId,
  ]);
  return result.affectedRows > 0;
}

module.exports = {
  listProgramsForTrainer,
  listProgramsForAdmin,
  findProgramById,
  createProgram,
  findProgramByIdForTrainer,
  updateProgramByIdForTrainer,
  deleteProgramByIdForTrainer,
  updateProgramByAdmin,
  deleteProgramByAdmin,
};
