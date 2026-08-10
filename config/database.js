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

function getStatusMessage() {
  return `MySQL config -> host=${dbConfig.host}, database=${dbConfig.database}`;
}

module.exports = {
  connect,
  query,
  close,
  dbConfig,
  getStatusMessage,
};
