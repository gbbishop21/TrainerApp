const { query } = require("../config/database");
const WorkoutProgramExercise = require("./WorkoutProgramExercise");

async function createWorkout({ workoutProgramId, name }) {
  const [[row]] = await query(
    "SELECT COALESCE(MAX(order_index), 0) + 1 AS next FROM program_workouts WHERE workout_program_id = ?",
    [workoutProgramId],
  );
  const [result] = await query(
    "INSERT INTO program_workouts (workout_program_id, name, order_index) VALUES (?, ?, ?)",
    [workoutProgramId, name, row.next],
  );

  return {
    id: result.insertId,
    workout_program_id: workoutProgramId,
    name,
    order_index: row.next,
  };
}

async function findWorkoutInProgram(workoutId, workoutProgramId) {
  const [rows] = await query(
    "SELECT id, workout_program_id, name, order_index FROM program_workouts WHERE id = ? AND workout_program_id = ? LIMIT 1",
    [workoutId, workoutProgramId],
  );
  return rows[0] || null;
}

async function renameWorkout(workoutId, workoutProgramId, name) {
  const [result] = await query(
    "UPDATE program_workouts SET name = ? WHERE id = ? AND workout_program_id = ?",
    [name, workoutId, workoutProgramId],
  );
  return result.affectedRows > 0;
}

async function deleteWorkout(workoutId, workoutProgramId) {
  const [result] = await query(
    "DELETE FROM program_workouts WHERE id = ? AND workout_program_id = ?",
    [workoutId, workoutProgramId],
  );
  return result.affectedRows > 0;
}

// Returns the program's workouts in order, each with its exercises nested.
async function listWorkoutsWithExercises(workoutProgramId) {
  const [workouts] = await query(
    "SELECT id, workout_program_id, name, order_index FROM program_workouts WHERE workout_program_id = ? ORDER BY order_index ASC, id ASC",
    [workoutProgramId],
  );
  const exercises =
    await WorkoutProgramExercise.listExercisesForProgram(workoutProgramId);

  return workouts.map((workout) => ({
    ...workout,
    exercises: exercises.filter((item) => item.workout_id === workout.id),
  }));
}

module.exports = {
  createWorkout,
  findWorkoutInProgram,
  renameWorkout,
  deleteWorkout,
  listWorkoutsWithExercises,
};
