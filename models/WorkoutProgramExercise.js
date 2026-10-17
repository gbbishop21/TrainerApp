const { query } = require("../config/database");

async function addExerciseToProgram({
  workoutProgramId,
  workoutId = null,
  exerciseId,
  orderIndex = null,
  sets = 3,
  reps = "10",
  targetWeightKg = null,
  durationMinutes = null,
  restSeconds = null,
  notes = null,
}) {
  // order_index is unique per program, so default to the next free slot.
  if (!orderIndex) {
    const [[row]] = await query(
      "SELECT COALESCE(MAX(order_index), 0) + 1 AS next FROM workout_program_exercises WHERE workout_program_id = ?",
      [workoutProgramId],
    );
    orderIndex = row.next;
  }

  const [result] = await query(
    "INSERT INTO workout_program_exercises (workout_program_id, workout_id, exercise_id, order_index, sets, reps, target_weight_kg, duration_minutes, rest_seconds, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      workoutProgramId,
      workoutId,
      exerciseId,
      orderIndex,
      sets,
      reps,
      targetWeightKg,
      durationMinutes,
      restSeconds,
      notes,
    ],
  );

  return {
    id: result.insertId,
    workout_program_id: workoutProgramId,
    workout_id: workoutId,
    exercise_id: exerciseId,
    order_index: orderIndex,
    sets,
    reps,
    target_weight_kg: targetWeightKg,
    duration_minutes: durationMinutes,
    rest_seconds: restSeconds,
    notes,
  };
}

async function listExercisesForProgram(workoutProgramId) {
  const [rows] = await query(
    `SELECT wpe.id, wpe.workout_program_id, wpe.workout_id, wpe.exercise_id, wpe.order_index, wpe.sets, wpe.reps, wpe.target_weight_kg, wpe.duration_minutes, wpe.rest_seconds, wpe.notes, e.name, e.description, e.category, e.equipment, e.difficulty
     FROM workout_program_exercises wpe
     JOIN exercises e ON e.id = wpe.exercise_id
     WHERE wpe.workout_program_id = ?
     ORDER BY wpe.order_index ASC`,
    [workoutProgramId],
  );
  return rows;
}

async function listExercisesForWorkout(workoutId) {
  const [rows] = await query(
    `SELECT wpe.id, wpe.workout_id, wpe.sets, wpe.reps, wpe.target_weight_kg, e.name
     FROM workout_program_exercises wpe
     JOIN exercises e ON e.id = wpe.exercise_id
     WHERE wpe.workout_id = ?
     ORDER BY wpe.order_index ASC`,
    [workoutId],
  );
  return rows;
}

async function updateProgramExercise(itemId, workoutProgramId, updates) {
  const fields = [];
  const values = [];

  for (const column of [
    "sets",
    "reps",
    "target_weight_kg",
    "rest_seconds",
    "notes",
  ]) {
    if (updates[column] !== undefined) {
      fields.push(`${column} = ?`);
      values.push(updates[column]);
    }
  }

  if (fields.length === 0) {
    return false;
  }

  values.push(itemId, workoutProgramId);
  const [result] = await query(
    `UPDATE workout_program_exercises SET ${fields.join(", ")} WHERE id = ? AND workout_program_id = ?`,
    values,
  );
  return result.affectedRows > 0;
}

async function removeProgramExercise(itemId, workoutProgramId) {
  const [result] = await query(
    "DELETE FROM workout_program_exercises WHERE id = ? AND workout_program_id = ?",
    [itemId, workoutProgramId],
  );
  return result.affectedRows > 0;
}

module.exports = {
  addExerciseToProgram,
  listExercisesForProgram,
  listExercisesForWorkout,
  updateProgramExercise,
  removeProgramExercise,
};
