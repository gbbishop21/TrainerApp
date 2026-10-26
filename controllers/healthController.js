const { connect, dbConfig } = require("../config/database");

// Reports whether the database is reachable and has been set up. Safe to
// expose: shows the host and database name, never credentials.
async function health(req, res) {
  const target = { host: dbConfig.host, port: dbConfig.port, database: dbConfig.database };

  try {
    const pool = await connect();
    await pool.query("SELECT 1");
    const [[admins]] = await pool.query(
      "SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1",
    );

    return res.json({
      success: true,
      status: "ok",
      database: "connected",
      target,
      admin_accounts: Number(admins.count),
    });
  } catch (error) {
    return res.status(503).json({
      success: false,
      status: "degraded",
      database: "unavailable",
      target,
      reason: error.code || error.message || "Unknown error",
      hint:
        target.host === "localhost"
          ? "No database host configured. On Railway, set MYSQL_URL (or DB_HOST/DB_USER/DB_PASSWORD/DB_NAME) on the app service."
          : undefined,
    });
  }
}

module.exports = {
  health,
};
