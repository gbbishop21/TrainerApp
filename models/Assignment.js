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

async function findAssignmentForClientProgram(clientId, workoutProgramId) {
  const [rows] = await query(
    `SELECT id, client_id, workout_program_id, assigned_by, due_date, status, notes
     FROM client_workout_assignments
     WHERE client_id = ? AND workout_program_id = ?
     ORDER BY assigned_at DESC, id DESC
     LIMIT 1`,
    [clientId, workoutProgramId],
  );
  return rows[0] || null;
}

async function listAssignmentsForTrainer(trainerId) {
  const [rows] = await query(
    `SELECT cwa.id, cwa.client_id, cwa.workout_program_id, cwa.assigned_by, cwa.assigned_at, cwa.due_date, cwa.status, cwa.notes,
            u.username AS client_username,
            u.name AS client_name,
            wp.title AS program_title,
            (SELECT COUNT(*) FROM feedback f WHERE f.assignment_id = cwa.id AND f.author_id <> ? AND f.is_read = 0) AS unread_feedback_count
     FROM client_workout_assignments cwa
     JOIN users u ON u.id = cwa.client_id
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     WHERE cwa.assigned_by = ?
     ORDER BY cwa.assigned_at DESC`,
    [trainerId, trainerId],
  );
  return rows;
}

async function listAssignmentsForAdmin() {
  const [rows] = await query(
    `SELECT cwa.id, cwa.client_id, cwa.workout_program_id, cwa.assigned_by, cwa.assigned_at, cwa.due_date, cwa.status, cwa.notes,
            client.username AS client_username,
            client.name AS client_name,
            wp.title AS program_title,
            trainer.username AS trainer_username,
            trainer.name AS trainer_name
     FROM client_workout_assignments cwa
     JOIN users client ON client.id = cwa.client_id
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     LEFT JOIN users trainer ON trainer.id = cwa.assigned_by
     ORDER BY cwa.assigned_at DESC`,
  );
  return rows;
}

async function listAssignmentsForClient(clientId) {
  const [rows] = await query(
    `SELECT cwa.id, cwa.client_id, cwa.workout_program_id, cwa.assigned_by, cwa.assigned_at, cwa.due_date, cwa.status, cwa.notes,
            wp.title AS program_title,
            wp.description AS program_description,
            trainer.username AS trainer_username,
            trainer.name AS trainer_name
     FROM client_workout_assignments cwa
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     LEFT JOIN users trainer ON trainer.id = cwa.assigned_by
     WHERE cwa.client_id = ?
     ORDER BY cwa.assigned_at DESC`,
    [clientId],
  );

  return rows;
}

async function findAssignmentForClient(assignmentId, clientId) {
  const [rows] = await query(
    "SELECT id, client_id, workout_program_id, status FROM client_workout_assignments WHERE id = ? AND client_id = ? LIMIT 1",
    [assignmentId, clientId],
  );
  return rows[0] || null;
}

async function findAssignmentForTrainer(assignmentId, trainerId) {
  const [rows] = await query(
    `SELECT cwa.id, cwa.client_id, cwa.workout_program_id, cwa.status
     FROM client_workout_assignments cwa
     JOIN users client ON client.id = cwa.client_id
     WHERE cwa.id = ? AND client.trainer_id = ?
     LIMIT 1`,
    [assignmentId, trainerId],
  );
  return rows[0] || null;
}

async function updateAssignmentByAdmin(assignmentId, updates) {
  const fields = [];
  const values = [];

  if (updates.client_id !== undefined) {
    fields.push("client_id = ?");
    values.push(updates.client_id);
  }
  if (updates.workout_program_id !== undefined) {
    fields.push("workout_program_id = ?");
    values.push(updates.workout_program_id);
  }
  if (updates.due_date !== undefined) {
    fields.push("due_date = ?");
    values.push(updates.due_date);
  }
  if (updates.status !== undefined) {
    fields.push("status = ?");
    values.push(updates.status);
  }
  if (updates.notes !== undefined) {
    fields.push("notes = ?");
    values.push(updates.notes);
  }
  if (updates.assigned_by !== undefined) {
    fields.push("assigned_by = ?");
    values.push(updates.assigned_by);
  }

  if (fields.length === 0) {
    return false;
  }

  values.push(assignmentId);
  const [result] = await query(
    `UPDATE client_workout_assignments SET ${fields.join(", ")} WHERE id = ?`,
    values,
  );

  return result.affectedRows > 0;
}

async function deleteAssignmentByAdmin(assignmentId) {
  const [result] = await query(
    "DELETE FROM client_workout_assignments WHERE id = ?",
    [assignmentId],
  );

  return result.affectedRows > 0;
}

module.exports = {
  assignProgramToClient,
  findAssignmentForClientProgram,
  listAssignmentsForTrainer,
  listAssignmentsForAdmin,
  listAssignmentsForClient,
  findAssignmentForClient,
  findAssignmentForTrainer,
  updateAssignmentByAdmin,
  deleteAssignmentByAdmin,
};
