const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

let mysql = null;

try {
  mysql = require("mysql2/promise");
} catch (error) {
  mysql = null;
}

// Connection settings. Local/Docker use DB_*; Railway's MySQL service exposes
// MYSQL* variables and a MYSQL_URL, so those are accepted too.
function readDbSettings(env = process.env) {
  const url = env.DB_URL || env.MYSQL_URL || env.DATABASE_URL;
  if (url && /^mysql:\/\//i.test(url)) {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: Number(parsed.port) || 3306,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, "") || "trainer_management",
    };
  }
  return {
    host: env.DB_HOST || env.MYSQLHOST || "localhost",
    port: Number(env.DB_PORT || env.MYSQLPORT) || 3306,
    user: env.DB_USER || env.MYSQLUSER || "root",
    password: env.DB_PASSWORD ?? env.MYSQLPASSWORD ?? "",
    database: env.DB_NAME || env.MYSQLDATABASE || "trainer_management",
  };
}

const dbConfig = {
  ...readDbSettings(),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000,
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

async function columnExists(connection, table, column) {
  const [rows] = await connection.query(
    `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [dbConfig.database, table, column],
  );
  return rows.length > 0;
}

async function ensureTrainingSupport() {
  try {
    const connection = await connect();

    await connection.query(`
      CREATE TABLE IF NOT EXISTS feedback (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        assignment_id BIGINT UNSIGNED NOT NULL,
        author_id BIGINT UNSIGNED NOT NULL,
        reply_to_id BIGINT UNSIGNED NULL,
        message TEXT NOT NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_feedback_assignment (assignment_id),
        KEY idx_feedback_author (author_id),
        CONSTRAINT fk_feedback_assignment FOREIGN KEY (assignment_id)
          REFERENCES client_workout_assignments(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_feedback_author FOREIGN KEY (author_id)
          REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_feedback_reply_to FOREIGN KEY (reply_to_id)
          REFERENCES feedback(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // The admin role is the source of truth; keep the legacy is_admin flag in step.
    await connection.query(
      "UPDATE users SET is_admin = (role = 'admin') WHERE is_admin <> (role = 'admin')",
    );

    await connection.query(`
      CREATE TABLE IF NOT EXISTS program_workouts (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        workout_program_id BIGINT UNSIGNED NOT NULL,
        name VARCHAR(150) NOT NULL,
        order_index INT UNSIGNED NOT NULL DEFAULT 1,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_program_workouts_program (workout_program_id),
        CONSTRAINT fk_program_workouts_program FOREIGN KEY (workout_program_id)
          REFERENCES workout_programs(id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    if (
      !(await columnExists(
        connection,
        "workout_program_exercises",
        "workout_id",
      ))
    ) {
      await connection.query(`
        ALTER TABLE workout_program_exercises
          ADD COLUMN workout_id BIGINT UNSIGNED NULL AFTER workout_program_id,
          ADD KEY idx_workout_program_exercises_workout (workout_id),
          ADD CONSTRAINT fk_program_exercises_workout FOREIGN KEY (workout_id)
            REFERENCES program_workouts(id) ON DELETE CASCADE ON UPDATE CASCADE
      `);
    }

    if (
      !(await columnExists(
        connection,
        "workout_program_exercises",
        "target_weight_kg",
      ))
    ) {
      await connection.query(
        "ALTER TABLE workout_program_exercises ADD COLUMN target_weight_kg DECIMAL(6,2) NULL AFTER reps",
      );
    }

    // Programs created before workouts existed: move their exercises into a default workout.
    const [orphanPrograms] = await connection.query(
      "SELECT DISTINCT workout_program_id FROM workout_program_exercises WHERE workout_id IS NULL",
    );
    for (const { workout_program_id: programId } of orphanPrograms) {
      const [result] = await connection.query(
        "INSERT INTO program_workouts (workout_program_id, name, order_index) VALUES (?, 'Workout A', 1)",
        [programId],
      );
      await connection.query(
        "UPDATE workout_program_exercises SET workout_id = ? WHERE workout_program_id = ? AND workout_id IS NULL",
        [result.insertId, programId],
      );
    }

    await connection.query(`
      CREATE TABLE IF NOT EXISTS workout_sessions (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        client_id BIGINT UNSIGNED NOT NULL,
        assignment_id BIGINT UNSIGNED NOT NULL,
        workout_id BIGINT UNSIGNED NULL,
        workout_name VARCHAR(150) NOT NULL,
        session_date DATE NOT NULL,
        notes TEXT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_workout_sessions_client (client_id),
        KEY idx_workout_sessions_assignment (assignment_id),
        CONSTRAINT fk_workout_sessions_client FOREIGN KEY (client_id)
          REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_workout_sessions_assignment FOREIGN KEY (assignment_id)
          REFERENCES client_workout_assignments(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_workout_sessions_workout FOREIGN KEY (workout_id)
          REFERENCES program_workouts(id) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS workout_session_sets (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        session_id BIGINT UNSIGNED NOT NULL,
        program_exercise_id BIGINT UNSIGNED NULL,
        exercise_name VARCHAR(150) NOT NULL,
        set_number INT UNSIGNED NOT NULL,
        target_reps VARCHAR(50) NULL,
        target_weight_kg DECIMAL(6,2) NULL,
        reps INT UNSIGNED NULL,
        weight_kg DECIMAL(6,2) NULL,
        PRIMARY KEY (id),
        KEY idx_session_sets_session (session_id),
        CONSTRAINT fk_session_sets_session FOREIGN KEY (session_id)
          REFERENCES workout_sessions(id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_session_sets_program_exercise FOREIGN KEY (program_exercise_id)
          REFERENCES workout_program_exercises(id) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    if (!(await columnExists(connection, "users", "weight_unit"))) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN weight_unit ENUM('kg', 'lb') NOT NULL DEFAULT 'kg' AFTER is_active",
      );
    }
    if (!(await columnExists(connection, "users", "goal_weight_kg"))) {
      await connection.query(
        "ALTER TABLE users ADD COLUMN goal_weight_kg DECIMAL(6,2) NULL AFTER weight_unit",
      );
    }

    // A copy of another trainer's shared program remembers where it came from,
    // so it can't be re-shared without the original creator's say.
    if (
      !(await columnExists(
        connection,
        "workout_programs",
        "copied_from_trainer_id",
      ))
    ) {
      await connection.query(`
        ALTER TABLE workout_programs
          ADD COLUMN copied_from_program_id BIGINT UNSIGNED NULL AFTER is_active,
          ADD COLUMN copied_from_trainer_id BIGINT UNSIGNED NULL AFTER copied_from_program_id,
          ADD CONSTRAINT fk_workout_programs_copied_program FOREIGN KEY (copied_from_program_id)
            REFERENCES workout_programs(id) ON DELETE SET NULL ON UPDATE CASCADE,
          ADD CONSTRAINT fk_workout_programs_copied_trainer FOREIGN KEY (copied_from_trainer_id)
            REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
      `);
    }

    // Sharing is a single per-program switch: shared programs appear in every
    // trainer's shared library. (Replaces the earlier per-trainer share list.)
    if (!(await columnExists(connection, "workout_programs", "is_shared"))) {
      await connection.query(
        "ALTER TABLE workout_programs ADD COLUMN is_shared TINYINT(1) NOT NULL DEFAULT 0 AFTER is_active",
      );
    }
    await connection.query("DROP TABLE IF EXISTS program_shares");

    // Per-exercise results of a session: a done flag and an optional note, so
    // clients can log an exercise without numbers. Sets hold the numbers.
    const [sessionExerciseTable] = await connection.query(
      `SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'workout_session_exercises'`,
      [dbConfig.database],
    );
    if (!sessionExerciseTable.length) {
      await connection.query(`
        CREATE TABLE workout_session_exercises (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          session_id BIGINT UNSIGNED NOT NULL,
          program_exercise_id BIGINT UNSIGNED NULL,
          exercise_name VARCHAR(150) NOT NULL,
          target_sets INT UNSIGNED NULL,
          target_reps VARCHAR(50) NULL,
          target_weight_kg DECIMAL(6,2) NULL,
          note TEXT NULL,
          PRIMARY KEY (id),
          KEY idx_session_exercises_session (session_id),
          CONSTRAINT fk_session_exercises_session FOREIGN KEY (session_id)
            REFERENCES workout_sessions(id) ON DELETE CASCADE ON UPDATE CASCADE,
          CONSTRAINT fk_session_exercises_program_exercise FOREIGN KEY (program_exercise_id)
            REFERENCES workout_program_exercises(id) ON DELETE SET NULL ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      // Sessions logged before this table existed only have sets; derive their exercises.
      await connection.query(`
        INSERT INTO workout_session_exercises (session_id, program_exercise_id, exercise_name, target_reps, target_weight_kg)
        SELECT session_id, program_exercise_id, exercise_name, MAX(target_reps), MAX(target_weight_kg)
        FROM workout_session_sets
        GROUP BY session_id, program_exercise_id, exercise_name
      `);
    }

    const library = require("../database/exerciseLibrary");
    const [existing] = await connection.query(
      "SELECT name FROM exercises WHERE created_by IS NULL",
    );
    const existingNames = new Set(
      existing.map((row) => row.name.toLowerCase()),
    );
    for (const exercise of library) {
      if (existingNames.has(exercise.name.toLowerCase())) {
        continue;
      }
      await connection.query(
        "INSERT INTO exercises (name, description, category, equipment, difficulty, created_by) VALUES (?, ?, ?, ?, ?, NULL)",
        [
          exercise.name,
          exercise.description,
          exercise.category,
          exercise.equipment,
          exercise.difficulty,
        ],
      );
    }
  } catch (error) {
    console.warn("Unable to ensure training support:", error.message);
  }
}

// Creates any missing table from database/schema.sql. Hosted databases (e.g.
// Railway) never run the Docker init scripts, so the app builds its own schema.
// The file's CREATE DATABASE / USE lines are skipped: the connection already
// points at the right database, whatever it is called.
async function ensureSchema() {
  const fs = require("fs");
  const sql = fs.readFileSync(
    path.resolve(__dirname, "../database/schema.sql"),
    "utf8",
  );
  const statements = sql
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter((statement) => /^CREATE TABLE/i.test(statement))
    .map((statement) =>
      statement.replace(
        /^CREATE TABLE\s+(?!IF NOT EXISTS)/i,
        "CREATE TABLE IF NOT EXISTS ",
      ),
    );

  const connection = await connect();
  for (const statement of statements) {
    await connection.query(statement);
  }
}

async function ensureTrainerCodes() {
  const connection = await connect();
  // Set when someone else chose the password (trainer-created client, admin
  // reset); the client is offered to replace it when they next sign in.
  if (!(await columnExists(connection, "users", "must_change_password"))) {
    await connection.query(
      "ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER is_active",
    );
  }
  if (!(await columnExists(connection, "users", "trainer_code"))) {
    await connection.query(
      "ALTER TABLE users ADD COLUMN trainer_code VARCHAR(12) NULL AFTER trainer_id, ADD UNIQUE KEY uq_users_trainer_code (trainer_code)",
    );
  }
  const [trainers] = await connection.query(
    "SELECT id FROM users WHERE role = 'trainer' AND trainer_code IS NULL",
  );
  if (trainers.length) {
    const User = require("../models/User");
    for (const trainer of trainers) {
      await User.assignTrainerCode(trainer.id);
    }
  }
}

// Waits for the database to accept connections (a hosted DB can start after
// the app), retrying with a short backoff before giving up.
async function waitForDatabase({ attempts = 15, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const connection = await connect();
      await connection.query("SELECT 1");
      return;
    } catch (error) {
      const reason = error.message || error.code || String(error);
      console.warn(
        `Database not reachable (attempt ${attempt}/${attempts}) at ${dbConfig.host}:${dbConfig.port}: ${reason}`,
      );
      if (attempt === attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

// Runs every startup step in order. Each step needs the previous one
// (tables before columns, columns before data).
async function bootstrapDatabase() {
  await waitForDatabase();
  await ensureSchema();
  await ensureUserTableSupport();
  await ensureTrainingSupport();
  await ensureTrainerCodes();
}

function getStatusMessage() {
  return `MySQL config -> host=${dbConfig.host}:${dbConfig.port}, database=${dbConfig.database}, user=${dbConfig.user}`;
}

module.exports = {
  connect,
  query,
  close,
  dbConfig,
  ensureUserTableSupport,
  ensureTrainingSupport,
  bootstrapDatabase,
  readDbSettings,
  getStatusMessage,
};
