const { connect } = require("../config/database");

async function health(req, res, next) {
  try {
    const pool = await connect();
    const [rows] = await pool.query("SELECT 1 AS ok");

    return res.json({
      success: true,
      status: "ok",
      database: rows[0]?.ok === 1 ? "connected" : "unavailable",
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  health,
};
