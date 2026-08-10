const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

let mysql = null;

try {
  mysql = require("mysql2/promise");
} catch (error) {
  mysql = null;
}

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "trainer_management",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 5000,
  acquireTimeout: 5000,
};

let pool = null;

async function connect() {
  if (!mysql) {
    throw new Error(
      "mysql2 is not installed. Install dependencies to enable database connections.",
    );
  }

  if (!pool) {
    pool = mysql.createPool(dbConfig);
  }

  return pool;
}

async function query(sql, params = []) {
  const connection = await connect();
  return connection.query(sql, params);
}

async function close() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

async function ensureUserTableSupport() {
  try {
    const connection = await connect();
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        role ENUM('trainer', 'client', 'admin') NOT NULL,
        trainer_id BIGINT UNSIGNED NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_users_email (email),
        KEY idx_users_role (role),
        KEY idx_users_trainer_id (trainer_id),
        CONSTRAINT fk_users_trainer FOREIGN KEY (trainer_id) REFERENCES users(id)
          ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.query(
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin TINYINT(1) NOT NULL DEFAULT 0",
    );
    await connection.query(
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active TINYINT(1) NOT NULL DEFAULT 1",
    );
  } catch (error) {
    console.warn("Unable to ensure user table support:", error.message);
  }
}

function getStatusMessage() {
  return `MySQL config -> host=${dbConfig.host}, database=${dbConfig.database}`;
}

module.exports = {
  connect,
  query,
  close,
  dbConfig,
  ensureUserTableSupport,
  getStatusMessage,
};
