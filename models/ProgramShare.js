// Programs are private to their creator unless the creator switches sharing
// on. Shared programs appear in every trainer's shared library, where other
// trainers can preview them and copy them into their own programs.
const { connect, query } = require("../config/database");

async function setShared(workoutProgramId, trainerId, isShared) {
  const [result] = await query(
    "UPDATE workout_programs SET is_shared = ? WHERE id = ? AND trainer_id = ?",
    [isShared ? 1 : 0, workoutProgramId, trainerId],
  );
  return result.affectedRows > 0;
}

// `copied_program_id` is the viewer's existing copy, if they already made one.
const LIBRARY_COLUMNS = `wp.id, wp.title, wp.description, wp.trainer_id, wp.created_at,
  owner.name AS owner_name, owner.username AS owner_username,
  (SELECT COUNT(*) FROM program_workouts pw WHERE pw.workout_program_id = wp.id) AS workout_count,
  (SELECT COUNT(*) FROM workout_program_exercises wpe WHERE wpe.workout_program_id = wp.id) AS exercise_count,
  (SELECT COUNT(*) FROM workout_programs c WHERE c.copied_from_program_id = wp.id) AS copy_count,
  (SELECT MAX(c.id) FROM workout_programs c WHERE c.copied_from_program_id = wp.id AND c.trainer_id = ?) AS copied_program_id`;

async function listSharedLibrary(trainerId) {
  const [rows] = await query(
    `SELECT ${LIBRARY_COLUMNS}
     FROM workout_programs wp
     JOIN users owner ON owner.id = wp.trainer_id
     WHERE wp.is_shared = 1 AND wp.is_active = 1 AND wp.trainer_id <> ?
     ORDER BY wp.created_at DESC`,
    [trainerId, trainerId],
  );
  return rows;
}

async function findSharedProgram(workoutProgramId, trainerId) {
  const [rows] = await query(
    `SELECT ${LIBRARY_COLUMNS}
     FROM workout_programs wp
     JOIN users owner ON owner.id = wp.trainer_id
     WHERE wp.id = ? AND wp.is_shared = 1 AND wp.is_active = 1 AND wp.trainer_id <> ?
     LIMIT 1`,
    [trainerId, workoutProgramId, trainerId],
  );
  return rows[0] || null;
}

// Copies a program with its workouts and exercise targets into a new program
// owned by `newOwnerId`. The copy is independent: later edits on either side
// don't affect the other.
async function copyProgram(source, newOwnerId) {
  const pool = await connect();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [programResult] = await connection.query(
      `INSERT INTO workout_programs (trainer_id, title, description, is_active, copied_from_program_id, copied_from_trainer_id)
       VALUES (?, ?, ?, 1, ?, ?)`,
      [newOwnerId, source.title, source.description, source.id, source.trainer_id],
    );
    const newProgramId = programResult.insertId;

    const [workouts] = await connection.query(
      "SELECT id, name, order_index FROM program_workouts WHERE workout_program_id = ? ORDER BY order_index, id",
      [source.id],
    );
    const workoutIdMap = new Map();
    for (const workout of workouts) {
      const [result] = await connection.query(
        "INSERT INTO program_workouts (workout_program_id, name, order_index) VALUES (?, ?, ?)",
        [newProgramId, workout.name, workout.order_index],
      );
      workoutIdMap.set(workout.id, result.insertId);
    }

    const [exercises] = await connection.query(
      `SELECT workout_id, exercise_id, order_index, sets, reps, target_weight_kg, duration_minutes, rest_seconds, notes
       FROM workout_program_exercises WHERE workout_program_id = ? ORDER BY order_index`,
      [source.id],
    );
    if (exercises.length) {
      await connection.query(
        `INSERT INTO workout_program_exercises
           (workout_program_id, workout_id, exercise_id, order_index, sets, reps, target_weight_kg, duration_minutes, rest_seconds, notes)
         VALUES ?`,
        [
          exercises.map((item) => [
            newProgramId,
            workoutIdMap.get(item.workout_id) ?? null,
            item.exercise_id,
            item.order_index,
            item.sets,
            item.reps,
            item.target_weight_kg,
            item.duration_minutes,
            item.rest_seconds,
            item.notes,
          ]),
        ],
      );
    }

    await connection.commit();
    return { id: newProgramId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  setShared,
  listSharedLibrary,
  findSharedProgram,
  copyProgram,
};
