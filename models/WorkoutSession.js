const { connect, query } = require("../config/database");

const SESSION_COLUMNS = `ws.id, ws.client_id, ws.assignment_id, ws.workout_id, ws.workout_name,
  DATE_FORMAT(ws.session_date, '%Y-%m-%d') AS session_date, ws.notes, ws.created_at,
  wp.title AS program_title, client.name AS client_name, client.username AS client_username`;

// exercises: [{ programExerciseId, exerciseName, targetSets, targetReps,
//               targetWeightKg, note, sets: [{ setNumber, reps, weightKg }] }]
// Every exercise in the list counts as done; sets are optional (simple mode).
async function createSession({
  clientId,
  assignmentId,
  workoutId,
  workoutName,
  sessionDate,
  notes = null,
  exercises,
}) {
  const pool = await connect();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [result] = await connection.query(
      "INSERT INTO workout_sessions (client_id, assignment_id, workout_id, workout_name, session_date, notes) VALUES (?, ?, ?, ?, ?, ?)",
      [clientId, assignmentId, workoutId, workoutName, sessionDate, notes],
    );
    const sessionId = result.insertId;

    await connection.query(
      "INSERT INTO workout_session_exercises (session_id, program_exercise_id, exercise_name, target_sets, target_reps, target_weight_kg, note) VALUES ?",
      [
        exercises.map((item) => [
          sessionId,
          item.programExerciseId,
          item.exerciseName,
          item.targetSets,
          item.targetReps,
          item.targetWeightKg,
          item.note,
        ]),
      ],
    );

    const sets = exercises.flatMap((item) =>
      item.sets.map((set) => [
        sessionId,
        item.programExerciseId,
        item.exerciseName,
        set.setNumber,
        item.targetReps,
        item.targetWeightKg,
        set.reps,
        set.weightKg,
      ]),
    );
    if (sets.length) {
      await connection.query(
        "INSERT INTO workout_session_sets (session_id, program_exercise_id, exercise_name, set_number, target_reps, target_weight_kg, reps, weight_kg) VALUES ?",
        [sets],
      );
    }

    // First logged session moves a fresh assignment into progress.
    await connection.query(
      "UPDATE client_workout_assignments SET status = 'in_progress' WHERE id = ? AND status = 'assigned'",
      [assignmentId],
    );

    await connection.commit();
    return { id: sessionId };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function attachSets(sessions) {
  if (sessions.length === 0) {
    return sessions;
  }
  const ids = sessions.map((session) => session.id);

  const [[sets], [exercises]] = await Promise.all([
    query(
      `SELECT session_id, program_exercise_id, exercise_name, set_number, target_reps, target_weight_kg, reps, weight_kg
       FROM workout_session_sets
       WHERE session_id IN (?)
       ORDER BY id ASC`,
      [ids],
    ),
    query(
      `SELECT session_id, program_exercise_id, exercise_name, target_sets, target_reps, target_weight_kg, note
       FROM workout_session_exercises
       WHERE session_id IN (?)
       ORDER BY id ASC`,
      [ids],
    ),
  ]);

  return sessions.map((session) => ({
    ...session,
    sets: sets.filter((set) => set.session_id === session.id),
    exercises: exercises.filter((item) => item.session_id === session.id),
  }));
}

async function listSessionsForClient(clientId, { limit = 50 } = {}) {
  const [rows] = await query(
    `SELECT ${SESSION_COLUMNS}
     FROM workout_sessions ws
     JOIN client_workout_assignments cwa ON cwa.id = ws.assignment_id
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     JOIN users client ON client.id = ws.client_id
     WHERE ws.client_id = ?
     ORDER BY ws.session_date DESC, ws.id DESC
     LIMIT ?`,
    [clientId, Number(limit)],
  );
  return attachSets(rows);
}

// Sessions logged against programs owned by this trainer.
async function listSessionsForTrainer(trainerId, { clientId = null, limit = 50 } = {}) {
  const params = [trainerId];
  let clientFilter = "";
  if (clientId) {
    clientFilter = "AND ws.client_id = ?";
    params.push(clientId);
  }
  params.push(Number(limit));

  const [rows] = await query(
    `SELECT ${SESSION_COLUMNS}
     FROM workout_sessions ws
     JOIN client_workout_assignments cwa ON cwa.id = ws.assignment_id
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     JOIN users client ON client.id = ws.client_id
     WHERE wp.trainer_id = ? ${clientFilter}
     ORDER BY ws.session_date DESC, ws.id DESC
     LIMIT ?`,
    params,
  );
  return attachSets(rows);
}

async function listSessionsForAdmin({ clientId = null, trainerId = null, limit = 100 } = {}) {
  const filters = [];
  const params = [];
  if (clientId) {
    filters.push("ws.client_id = ?");
    params.push(clientId);
  }
  if (trainerId) {
    filters.push("wp.trainer_id = ?");
    params.push(trainerId);
  }
  params.push(Number(limit));

  const [rows] = await query(
    `SELECT ${SESSION_COLUMNS}, trainer.name AS trainer_name
     FROM workout_sessions ws
     JOIN client_workout_assignments cwa ON cwa.id = ws.assignment_id
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     JOIN users client ON client.id = ws.client_id
     LEFT JOIN users trainer ON trainer.id = wp.trainer_id
     ${filters.length ? `WHERE ${filters.join(" AND ")}` : ""}
     ORDER BY ws.session_date DESC, ws.id DESC
     LIMIT ?`,
    params,
  );
  return attachSets(rows);
}

async function deleteSession(sessionId) {
  const [result] = await query("DELETE FROM workout_sessions WHERE id = ?", [sessionId]);
  return result.affectedRows > 0;
}

// Totals the client dashboard turns into XP, levels, streaks, and badges.
async function statsForClient(clientId) {
  const [[[totals]], [[exerciseTotals]], [[setTotals]], [dates], [workouts], [bests]] =
    await Promise.all([
      query("SELECT COUNT(*) AS sessions FROM workout_sessions WHERE client_id = ?", [clientId]),
      query(
        `SELECT COUNT(*) AS exercises, SUM(wse.note IS NOT NULL AND wse.note <> '') AS notes
         FROM workout_session_exercises wse
         JOIN workout_sessions ws ON ws.id = wse.session_id
         WHERE ws.client_id = ?`,
        [clientId],
      ),
      query(
        `SELECT COUNT(*) AS sets,
                COALESCE(SUM(wss.weight_kg * wss.reps), 0) AS volume_kg,
                SUM(wss.target_weight_kg IS NOT NULL AND wss.weight_kg >= wss.target_weight_kg) AS sets_on_target
         FROM workout_session_sets wss
         JOIN workout_sessions ws ON ws.id = wss.session_id
         WHERE ws.client_id = ?`,
        [clientId],
      ),
      query(
        "SELECT DISTINCT DATE_FORMAT(session_date, '%Y-%m-%d') AS date FROM workout_sessions WHERE client_id = ? ORDER BY date DESC",
        [clientId],
      ),
      query(
        `SELECT workout_id, COUNT(*) AS times, DATE_FORMAT(MAX(session_date), '%Y-%m-%d') AS last_done
         FROM workout_sessions WHERE client_id = ? AND workout_id IS NOT NULL
         GROUP BY workout_id`,
        [clientId],
      ),
      query(
        `SELECT wss.exercise_name, MAX(wss.weight_kg) AS best_kg
         FROM workout_session_sets wss
         JOIN workout_sessions ws ON ws.id = wss.session_id
         WHERE ws.client_id = ? AND wss.weight_kg IS NOT NULL
         GROUP BY wss.exercise_name`,
        [clientId],
      ),
    ]);

  return {
    sessions: Number(totals.sessions) || 0,
    exercises: Number(exerciseTotals.exercises) || 0,
    notes: Number(exerciseTotals.notes) || 0,
    sets: Number(setTotals.sets) || 0,
    volume_kg: Number(setTotals.volume_kg) || 0,
    sets_on_target: Number(setTotals.sets_on_target) || 0,
    dates: dates.map((row) => row.date),
    workouts: workouts.map((row) => ({ ...row, times: Number(row.times) })),
    bests: Object.fromEntries(bests.map((row) => [row.exercise_name, Number(row.best_kg)])),
  };
}

module.exports = {
  createSession,
  statsForClient,
  listSessionsForAdmin,
  deleteSession,
  listSessionsForClient,
  listSessionsForTrainer,
};
