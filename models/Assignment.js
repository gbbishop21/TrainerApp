const { query } = require("../config/database");

async function assignProgramToClient({
  clientId,
  workoutProgramId,
  assignedBy,
  dueDate = null,
  status = "assigned",
  notes = null,
}) {
  const [result] = await query(
    "INSERT INTO client_workout_assignments (client_id, workout_program_id, assigned_by, due_date, status, notes) VALUES (?, ?, ?, ?, ?, ?)",
    [clientId, workoutProgramId, assignedBy, dueDate, status, notes],
  );

  return {
    id: result.insertId,
    client_id: clientId,
    workout_program_id: workoutProgramId,
    assigned_by: assignedBy,
    due_date: dueDate,
    status,
    notes,
  };
}

async function listAssignmentsForTrainer(trainerId) {
  const [rows] = await query(
    `SELECT cwa.id, cwa.client_id, cwa.workout_program_id, cwa.assigned_by, cwa.assigned_at, cwa.due_date, cwa.status, cwa.notes,
            u.name AS client_name,
            wp.title AS program_title
     FROM client_workout_assignments cwa
     JOIN users u ON u.id = cwa.client_id
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     WHERE cwa.assigned_by = ?
     ORDER BY cwa.assigned_at DESC`,
    [trainerId],
  );
  return rows;
}

module.exports = {
  assignProgramToClient,
  listAssignmentsForTrainer,
};
