const { query } = require("../config/database");

async function listProgressLogsForClient(clientId) {
  const [rows] = await query(
    // Plain YYYY-MM-DD so the browser never shifts the day across timezones.
    "SELECT id, client_id, DATE_FORMAT(log_date, '%Y-%m-%d') AS log_date, weight_kg, body_fat_pct, notes, created_at FROM progress_logs WHERE client_id = ? ORDER BY progress_logs.log_date DESC, id DESC",
    [clientId],
  );
  return rows;
}

async function createProgressLog({
  clientId,
  logDate,
  weightKg,
  bodyFatPct,
  notes,
}) {
  const [result] = await query(
    "INSERT INTO progress_logs (client_id, log_date, weight_kg, body_fat_pct, notes) VALUES (?, ?, ?, ?, ?)",
    [clientId, logDate, weightKg, bodyFatPct, notes],
  );

  return {
    id: result.insertId,
    client_id: clientId,
    log_date: logDate,
    weight_kg: weightKg,
    body_fat_pct: bodyFatPct,
    notes,
  };
}

module.exports = {
  listProgressLogsForClient,
  createProgressLog,
};
