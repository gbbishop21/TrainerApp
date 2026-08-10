const { query } = require("../config/database");

async function addExerciseToProgram({
  workoutProgramId,
  exerciseId,
  orderIndex = 1,
  sets = 3,
  reps = "10",
  durationMinutes = null,
  restSeconds = null,
  notes = null,
}) {
  const [result] = await query(
    "INSERT INTO workout_program_exercises (workout_program_id, exercise_id, order_index, sets, reps, duration_minutes, rest_seconds, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [
      workoutProgramId,
      exerciseId,
      orderIndex,
      sets,
      reps,
      durationMinutes,
      restSeconds,
      notes,
    ],
  );

  return {
    id: result.insertId,
    workout_program_id: workoutProgramId,
    exercise_id: exerciseId,
    order_index: orderIndex,
    sets,
    reps,
    duration_minutes: durationMinutes,
    rest_seconds: restSeconds,
    notes,
  };
}

async function listExercisesForProgram(workoutProgramId) {
  const [rows] = await query(
    `SELECT wpe.id, wpe.workout_program_id, wpe.exercise_id, wpe.order_index, wpe.sets, wpe.reps, wpe.duration_minutes, wpe.rest_seconds, wpe.notes, e.name, e.category, e.equipment, e.difficulty
     FROM workout_program_exercises wpe
     JOIN exercises e ON e.id = wpe.exercise_id
     WHERE wpe.workout_program_id = ?
     ORDER BY wpe.order_index ASC`,
    [workoutProgramId],
  );
  return rows;
}

module.exports = {
  addExerciseToProgram,
  listExercisesForProgram,
};
