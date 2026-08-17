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
        username VARCHAR(100) NOT NULL,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        role ENUM('trainer', 'client', 'admin') NOT NULL,
        trainer_id BIGINT UNSIGNED NULL,
        is_admin TINYINT(1) NOT NULL DEFAULT 0,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_users_username (username),
        UNIQUE KEY uq_users_email (email),
        KEY idx_users_role (role),
        KEY idx_users_trainer_id (trainer_id),
        CONSTRAINT fk_users_trainer FOREIGN KEY (trainer_id) REFERENCES users(id)
          ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [columns] = await connection.query(
      `
        SELECT COLUMN_NAME
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'
      `,
      [dbConfig.database],
    );

    const columnNames = new Set(
      columns.map((column) => String(column.COLUMN_NAME).toLowerCase()),
    );

    if (!columnNames.has("is_admin")) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0",
      );
    }

    if (!columnNames.has("is_active")) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1",
      );
    }

    if (!columnNames.has("username")) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN username VARCHAR(100) NULL",
      );

      const [users] = await connection.query(
        "SELECT id, email FROM users ORDER BY id ASC",
      );

      for (const user of users) {
        const localPart = `user-${user.id}`;
        await connection.query("UPDATE users SET username = ? WHERE id = ?", [
          localPart,
          user.id,
        ]);
      }

      await connection.query(
        "ALTER TABLE users MODIFY username VARCHAR(100) NOT NULL",
      );
    }

    const [usernameIndexes] = await connection.query(
      `
        SELECT INDEX_NAME
        FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_username'
      `,
      [dbConfig.database],
    );

    if (usernameIndexes.length === 0) {
      await connection.query(
        "ALTER TABLE users ADD UNIQUE KEY uq_users_username (username)",
      );
    }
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
