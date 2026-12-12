const { query } = require("../config/database");

// Every weighted set a client has logged in a workout session.
async function listSessionLiftsForClient(clientId) {
  const [rows] = await query(
    `SELECT wss.id, DATE_FORMAT(ws.session_date, '%Y-%m-%d') AS date, wss.exercise_name,
            wss.reps, wss.target_reps, wss.weight_kg
     FROM workout_session_sets wss
     JOIN workout_sessions ws ON ws.id = wss.session_id
     WHERE ws.client_id = ? AND wss.reps > 0 AND wss.weight_kg > 0
     ORDER BY ws.session_date ASC, wss.id ASC`,
    [clientId],
  );
  return rows;
}

async function listForClient(clientId) {
  const [rows] = await query(
    `SELECT id, DATE_FORMAT(record_date, '%Y-%m-%d') AS date, exercise_name, reps, weight_kg, notes
     FROM personal_records
     WHERE client_id = ?
     ORDER BY record_date ASC, id ASC`,
    [clientId],
  );
  return rows;
}

async function create({ clientId, exerciseName, reps, weightKg, recordDate, notes }) {
  const [result] = await query(
    "INSERT INTO personal_records (client_id, exercise_name, reps, weight_kg, record_date, notes) VALUES (?, ?, ?, ?, ?, ?)",
    [clientId, exerciseName, reps, weightKg, recordDate, notes],
  );
  return {
    id: result.insertId,
    date: recordDate,
    exercise_name: exerciseName,
    reps,
    weight_kg: weightKg,
    notes,
  };
}

async function deleteForClient(recordId, clientId) {
  const [result] = await query(
    "DELETE FROM personal_records WHERE id = ? AND client_id = ?",
    [recordId, clientId],
  );
  return result.affectedRows > 0;
}

module.exports = {
  listSessionLiftsForClient,
  listForClient,
  create,
  deleteForClient,
};
