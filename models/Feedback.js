const { query } = require("../config/database");

async function listForAssignment(assignmentId) {
  const [rows] = await query(
    `SELECT f.id, f.assignment_id, f.author_id, f.reply_to_id, f.message, f.is_read, f.created_at,
            u.name AS author_name, u.username AS author_username, u.role AS author_role
     FROM feedback f
     JOIN users u ON u.id = f.author_id
     WHERE f.assignment_id = ?
     ORDER BY f.created_at ASC, f.id ASC`,
    [assignmentId],
  );
  return rows;
}

async function create({ assignmentId, authorId, replyToId = null, message }) {
  const [result] = await query(
    "INSERT INTO feedback (assignment_id, author_id, reply_to_id, message) VALUES (?, ?, ?, ?)",
    [assignmentId, authorId, replyToId, message],
  );
  const [rows] = await query(
    `SELECT f.id, f.assignment_id, f.author_id, f.reply_to_id, f.message, f.is_read, f.created_at,
            u.name AS author_name, u.username AS author_username, u.role AS author_role
     FROM feedback f JOIN users u ON u.id = f.author_id WHERE f.id = ?`,
    [result.insertId],
  );
  return rows[0];
}

async function markReadForAssignment(assignmentId, readerId) {
  const [result] = await query(
    "UPDATE feedback SET is_read = 1 WHERE assignment_id = ? AND author_id <> ? AND is_read = 0",
    [assignmentId, readerId],
  );
  return result.affectedRows;
}

async function countUnreadForTrainer(trainerId) {
  const [rows] = await query(
    `SELECT COUNT(*) AS unread_count
     FROM feedback f
     JOIN client_workout_assignments cwa ON cwa.id = f.assignment_id
     JOIN users client ON client.id = cwa.client_id
     WHERE client.trainer_id = ? AND f.author_id <> ? AND f.is_read = 0`,
    [trainerId, trainerId],
  );
  return Number(rows[0]?.unread_count || 0);
}

module.exports = {
  listForAssignment,
  create,
  markReadForAssignment,
  countUnreadForTrainer,
};
