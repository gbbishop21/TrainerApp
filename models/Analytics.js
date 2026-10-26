const { query } = require("../config/database");

// Volume = weight × reps, counted only for sets where both were logged.
const VOLUME = "COALESCE(SUM(wss.weight_kg * wss.reps), 0)";

async function overview({ days = 30 } = {}) {
  const [[users]] = await query(`
    SELECT
      SUM(role = 'client') AS clients,
      SUM(role = 'trainer') AS trainers,
      SUM(role = 'admin') AS admins,
      SUM(is_active = 0) AS inactive
    FROM users`);

  const [[activity]] = await query(
    `SELECT
       COUNT(DISTINCT ws.id) AS sessions,
       COUNT(DISTINCT ws.client_id) AS active_clients,
       COUNT(wss.id) AS sets,
       ${VOLUME} AS volume_kg
     FROM workout_sessions ws
     LEFT JOIN workout_session_sets wss ON wss.session_id = ws.id
     WHERE ws.session_date >= CURDATE() - INTERVAL ? DAY`,
    [Number(days)],
  );

  const [[content]] = await query(`
    SELECT
      (SELECT COUNT(*) FROM workout_programs) AS programs,
      (SELECT COUNT(*) FROM client_workout_assignments) AS assignments,
      (SELECT COUNT(*) FROM exercises) AS exercises,
      (SELECT COUNT(*) FROM workout_sessions) AS sessions_all_time`);

  return {
    clients: Number(users.clients) || 0,
    trainers: Number(users.trainers) || 0,
    admins: Number(users.admins) || 0,
    inactive: Number(users.inactive) || 0,
    sessions: Number(activity.sessions) || 0,
    active_clients: Number(activity.active_clients) || 0,
    sets: Number(activity.sets) || 0,
    volume_kg: Number(activity.volume_kg) || 0,
    programs: Number(content.programs) || 0,
    assignments: Number(content.assignments) || 0,
    exercises: Number(content.exercises) || 0,
    sessions_all_time: Number(content.sessions_all_time) || 0,
  };
}

// Sessions and volume per ISO week (Monday start) for the last `weeks` weeks.
async function weeklyTrend({ weeks = 12 } = {}) {
  const [rows] = await query(
    `SELECT
       DATE_FORMAT(DATE_SUB(ws.session_date, INTERVAL WEEKDAY(ws.session_date) DAY), '%Y-%m-%d') AS week_start,
       COUNT(DISTINCT ws.id) AS sessions,
       ${VOLUME} AS volume_kg
     FROM workout_sessions ws
     LEFT JOIN workout_session_sets wss ON wss.session_id = ws.id
     WHERE ws.session_date >= DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY) - INTERVAL ? WEEK
     GROUP BY week_start
     ORDER BY week_start`,
    [Number(weeks) - 1],
  );
  const byWeek = new Map(rows.map((row) => [row.week_start, row]));

  // Fill empty weeks so the chart shows gaps as zero rather than skipping them.
  const result = [];
  const monday = new Date();
  monday.setUTCHours(0, 0, 0, 0);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = new Date(monday);
    start.setUTCDate(start.getUTCDate() - i * 7);
    const key = start.toISOString().slice(0, 10);
    const row = byWeek.get(key);
    result.push({
      week_start: key,
      sessions: Number(row?.sessions) || 0,
      volume_kg: Number(row?.volume_kg) || 0,
    });
  }
  return result;
}

async function topWorkouts({ days = 30, limit = 8 } = {}) {
  const [rows] = await query(
    `SELECT ws.workout_name, wp.title AS program_title, COUNT(*) AS sessions,
            COUNT(DISTINCT ws.client_id) AS clients
     FROM workout_sessions ws
     JOIN client_workout_assignments cwa ON cwa.id = ws.assignment_id
     JOIN workout_programs wp ON wp.id = cwa.workout_program_id
     WHERE ws.session_date >= CURDATE() - INTERVAL ? DAY
     GROUP BY ws.workout_name, wp.title
     ORDER BY sessions DESC, ws.workout_name
     LIMIT ?`,
    [Number(days), Number(limit)],
  );
  return rows;
}

async function topExercises({ days = 30, limit = 10 } = {}) {
  const [rows] = await query(
    `SELECT wss.exercise_name,
            COUNT(DISTINCT ws.id) AS sessions,
            COUNT(*) AS sets,
            MAX(wss.weight_kg) AS max_weight_kg,
            ROUND(AVG(wss.weight_kg), 1) AS avg_weight_kg,
            ${VOLUME} AS volume_kg
     FROM workout_session_sets wss
     JOIN workout_sessions ws ON ws.id = wss.session_id
     WHERE ws.session_date >= CURDATE() - INTERVAL ? DAY
     GROUP BY wss.exercise_name
     ORDER BY sessions DESC, sets DESC
     LIMIT ?`,
    [Number(days), Number(limit)],
  );
  return rows;
}

async function trainerActivity({ days = 30 } = {}) {
  const [rows] = await query(
    `SELECT t.id, t.name, t.username, t.is_active,
            (SELECT COUNT(*) FROM users c WHERE c.trainer_id = t.id AND c.role = 'client') AS clients,
            (SELECT COUNT(*) FROM workout_programs wp WHERE wp.trainer_id = t.id) AS programs,
            (SELECT COUNT(*)
               FROM workout_sessions ws
               JOIN client_workout_assignments cwa ON cwa.id = ws.assignment_id
               JOIN workout_programs wp ON wp.id = cwa.workout_program_id
              WHERE wp.trainer_id = t.id AND ws.session_date >= CURDATE() - INTERVAL ? DAY) AS sessions
     FROM users t
     WHERE t.role = 'trainer'
     ORDER BY sessions DESC, t.name`,
    [Number(days)],
  );
  return rows;
}

async function clientActivity({ days = 30, limit = 10 } = {}) {
  const [rows] = await query(
    `SELECT c.id, c.name, c.username, t.name AS trainer_name,
            COUNT(ws.id) AS sessions,
            DATE_FORMAT(MAX(ws.session_date), '%Y-%m-%d') AS last_session
     FROM users c
     LEFT JOIN users t ON t.id = c.trainer_id
     LEFT JOIN workout_sessions ws
       ON ws.client_id = c.id AND ws.session_date >= CURDATE() - INTERVAL ? DAY
     WHERE c.role = 'client'
     GROUP BY c.id, c.name, c.username, t.name
     ORDER BY sessions DESC, c.name
     LIMIT ?`,
    [Number(days), Number(limit)],
  );
  return rows;
}

// Exercises that have at least one weighted set, for the strength-trend picker.
async function weightedExerciseNames() {
  const [rows] = await query(
    `SELECT exercise_name, COUNT(*) AS sets
     FROM workout_session_sets
     WHERE weight_kg IS NOT NULL
     GROUP BY exercise_name
     ORDER BY sets DESC, exercise_name`,
  );
  return rows.map((row) => row.exercise_name);
}

// Heaviest set per session date for one exercise, optionally for one client.
async function strengthTrend({ exerciseName, clientId = null }) {
  const params = [exerciseName];
  let clientFilter = "";
  if (clientId) {
    clientFilter = "AND ws.client_id = ?";
    params.push(clientId);
  }

  const [rows] = await query(
    `SELECT DATE_FORMAT(ws.session_date, '%Y-%m-%d') AS date,
            MAX(wss.weight_kg) AS max_weight_kg,
            COUNT(DISTINCT ws.client_id) AS clients
     FROM workout_session_sets wss
     JOIN workout_sessions ws ON ws.id = wss.session_id
     WHERE wss.exercise_name = ? AND wss.weight_kg IS NOT NULL ${clientFilter}
     GROUP BY ws.session_date
     ORDER BY ws.session_date`,
    params,
  );
  return rows.map((row) => ({ ...row, max_weight_kg: Number(row.max_weight_kg) }));
}

module.exports = {
  overview,
  weeklyTrend,
  topWorkouts,
  topExercises,
  trainerActivity,
  clientActivity,
  weightedExerciseNames,
  strengthTrend,
};
