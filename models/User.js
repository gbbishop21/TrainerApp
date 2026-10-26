const { query } = require("../config/database");
const {
  generateTrainerCode,
  normalizeTrainerCode,
} = require("../utils/trainerCode");

// Database errors are deliberately not caught here. An unreachable database
// must surface as an error (and in the logs), never as "user not found",
// which made login report "Invalid credentials" when the DB was down.

function normalizeUsername(username) {
  return String(username || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");
}

function buildFallbackUsername(email, id) {
  const localPart = String(email || "")
    .trim()
    .toLowerCase()
    .split("@")[0]
    .replace(/[^a-z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[.-]+|[.-]+$/g, "");

  return localPart || `user-${id || Date.now()}`;
}

function duplicateError(message) {
  const error = new Error(message);
  error.code = "ER_DUP_ENTRY";
  return error;
}

async function createUser({
  name,
  username,
  email,
  password,
  role,
  trainerId = null,
  isAdmin = false,
  isActive = true,
  mustChangePassword = false,
}) {
  const normalizedEmail = String(email).trim().toLowerCase();
  let normalizedUsername = normalizeUsername(username) || buildFallbackUsername(normalizedEmail);

  if (await findByEmail(normalizedEmail)) {
    throw duplicateError("User already exists");
  }

  if (await findByUsername(normalizedUsername)) {
    if (normalizeUsername(username)) {
      throw duplicateError("Username already exists");
    }

    let suffix = 2;
    while (await findByUsername(`${normalizedUsername}-${suffix}`)) {
      suffix += 1;
    }
    normalizedUsername = `${normalizedUsername}-${suffix}`;
  }

  let result;
  try {
    [result] = await query(
      "INSERT INTO users (username, name, email, password, role, trainer_id, is_admin, is_active, must_change_password) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        normalizedUsername,
        name,
        normalizedEmail,
        password,
        role,
        trainerId,
        isAdmin ? 1 : 0,
        isActive ? 1 : 0,
        mustChangePassword ? 1 : 0,
      ],
    );
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      throw duplicateError("User already exists");
    }
    console.error("User.createUser database insert failed:", error.message);
    throw error;
  }

  const trainerCode = role === "trainer" ? await assignTrainerCode(result.insertId) : null;

  return {
    id: result.insertId,
    username: normalizedUsername,
    name,
    email: normalizedEmail,
    role,
    trainer_id: trainerId,
    trainer_code: trainerCode,
    is_admin: Boolean(isAdmin),
    is_active: Boolean(isActive),
  };
}

async function findByEmail(email) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const [rows] = await query("SELECT * FROM users WHERE email = ? LIMIT 1", [
    normalizedEmail,
  ]);
  return rows[0] || null;
}

async function findByUsername(username) {
  const normalizedUsername = normalizeUsername(username);
  if (!normalizedUsername) {
    return null;
  }
  const [rows] = await query("SELECT * FROM users WHERE username = ? LIMIT 1", [
    normalizedUsername,
  ]);
  return rows[0] || null;
}

async function findById(id) {
  const [rows] = await query("SELECT * FROM users WHERE id = ? LIMIT 1", [
    Number(id),
  ]);
  return rows[0] || null;
}

/* ---------- Trainer join codes ---------- */

// Gives a trainer a fresh code (replacing any existing one). Retries on the
// rare collision with another trainer's code.
async function assignTrainerCode(userId) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = generateTrainerCode();
    try {
      await query("UPDATE users SET trainer_code = ? WHERE id = ?", [code, userId]);
      return code;
    } catch (error) {
      if (error?.code !== "ER_DUP_ENTRY") throw error;
    }
  }
  throw new Error("Could not generate a unique trainer code");
}

// Makes sure a trainer has a code, keeping the existing one if present.
async function ensureTrainerCode(userId) {
  const user = await findById(userId);
  if (!user || user.role !== "trainer") return null;
  return user.trainer_code || assignTrainerCode(user.id);
}

// Active trainer for a join code, or null. Accepts "abc-123" style input.
async function findTrainerByCode(code) {
  const normalized = normalizeTrainerCode(code);
  if (!normalized) return null;
  const [rows] = await query(
    "SELECT * FROM users WHERE trainer_code = ? AND role = 'trainer' AND is_active = 1 LIMIT 1",
    [normalized],
  );
  return rows[0] || null;
}

/* ---------- Listing & updates ---------- */

async function listUsers({ search = "", role = null, limit = 20, offset = 0 } = {}) {
  const searchPattern = `%${search}%`;
  let sql =
    "SELECT id, username, name, email, role, trainer_id, is_admin, is_active, created_at, updated_at FROM users WHERE (name LIKE ? OR email LIKE ? OR username LIKE ?)";
  const params = [searchPattern, searchPattern, searchPattern];

  if (role) {
    sql += " AND role = ?";
    params.push(role);
  }

  sql += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
  params.push(Number(limit), Number(offset));

  const [rows] = await query(sql, params);
  return rows;
}

// Admin directory: every user with their trainer and activity counts.
async function listUsersWithStats({ search = "", role = null } = {}) {
  const searchPattern = `%${search}%`;
  const params = [searchPattern, searchPattern, searchPattern];
  let roleFilter = "";
  if (role) {
    roleFilter = "AND u.role = ?";
    params.push(role);
  }

  const [rows] = await query(
    `SELECT u.id, u.username, u.name, u.email, u.role, u.trainer_id, u.trainer_code, u.is_active, u.created_at,
            t.name AS trainer_name,
            (SELECT COUNT(*) FROM users c WHERE c.trainer_id = u.id AND c.role = 'client') AS client_count,
            (SELECT COUNT(*) FROM workout_sessions ws WHERE ws.client_id = u.id) AS session_count,
            (SELECT DATE_FORMAT(MAX(ws.session_date), '%Y-%m-%d') FROM workout_sessions ws WHERE ws.client_id = u.id) AS last_session
     FROM users u
     LEFT JOIN users t ON t.id = u.trainer_id
     WHERE (u.name LIKE ? OR u.email LIKE ? OR u.username LIKE ?) ${roleFilter}
     ORDER BY FIELD(u.role, 'admin', 'trainer', 'client'), u.name`,
    params,
  );
  return rows;
}

async function updateUserById(userId, updates) {
  const fields = [];
  const values = [];

  if (updates.name) {
    fields.push("name = ?");
    values.push(updates.name);
  }
  if (updates.username) {
    const normalizedUsername = normalizeUsername(updates.username);
    const usernameOwner = await findByUsername(normalizedUsername);
    if (usernameOwner && Number(usernameOwner.id) !== Number(userId)) {
      throw duplicateError("Username already exists");
    }
    fields.push("username = ?");
    values.push(normalizedUsername);
  }
  if (updates.email) {
    fields.push("email = ?");
    values.push(updates.email);
  }
  if (updates.role) {
    fields.push("role = ?");
    values.push(updates.role);
  }
  if (updates.trainer_id !== undefined) {
    fields.push("trainer_id = ?");
    values.push(updates.trainer_id);
  }
  if (updates.is_admin !== undefined) {
    fields.push("is_admin = ?");
    values.push(updates.is_admin ? 1 : 0);
  }
  if (updates.is_active !== undefined) {
    fields.push("is_active = ?");
    values.push(updates.is_active ? 1 : 0);
  }

  if (fields.length === 0) {
    return false;
  }

  values.push(userId);
  const [result] = await query(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`, values);
  return result.affectedRows > 0;
}

async function updateWeightUnit(userId, weightUnit) {
  const [result] = await query("UPDATE users SET weight_unit = ? WHERE id = ?", [
    weightUnit,
    userId,
  ]);
  return result.affectedRows > 0;
}

async function updateGoalWeight(userId, goalWeightKg) {
  await query("UPDATE users SET goal_weight_kg = ? WHERE id = ?", [goalWeightKg, userId]);
}

// mustChange: true when someone other than the user picked this password.
async function updatePasswordById(userId, passwordHash, { mustChange = false } = {}) {
  const [result] = await query(
    "UPDATE users SET password = ?, must_change_password = ? WHERE id = ?",
    [passwordHash, mustChange ? 1 : 0, userId],
  );
  return result.affectedRows > 0;
}

async function deleteUserById(userId) {
  const [result] = await query("DELETE FROM users WHERE id = ?", [Number(userId)]);
  return result.affectedRows > 0;
}

module.exports = {
  createUser,
  findByEmail,
  findByUsername,
  findById,
  assignTrainerCode,
  ensureTrainerCode,
  findTrainerByCode,
  listUsers,
  listUsersWithStats,
  updateUserById,
  updatePasswordById,
  updateWeightUnit,
  updateGoalWeight,
  deleteUserById,
  normalizeUsername,
  buildFallbackUsername,
};
