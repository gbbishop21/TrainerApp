const { query } = require("../config/database");

const memoryUsers = [];
let nextId = 1;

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

  return localPart || `user-${id || nextId}`;
}

function toUserRecord(user) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    email: user.email,
    role: user.role,
    trainer_id: user.trainer_id ?? null,
    is_admin: Boolean(user.is_admin),
    is_active: user.is_active !== undefined ? Boolean(user.is_active) : true,
    password: user.password,
  };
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
}) {
  const normalizedEmail = String(email).trim().toLowerCase();
  let normalizedUsername = normalizeUsername(username) || buildFallbackUsername(normalizedEmail);

  const existingUser = await findByEmail(normalizedEmail);
  if (existingUser) {
    const error = new Error("User already exists");
    error.code = "ER_DUP_ENTRY";
    throw error;
  }

  const existingUsername = await findByUsername(normalizedUsername);
  if (existingUsername) {
    if (normalizeUsername(username)) {
      const error = new Error("Username already exists");
      error.code = "ER_DUP_ENTRY";
      throw error;
    }

    let suffix = 2;
    while (await findByUsername(`${normalizedUsername}-${suffix}`)) {
      suffix += 1;
    }
    normalizedUsername = `${normalizedUsername}-${suffix}`;
  }

  try {
    const [result] = await query(
      "INSERT INTO users (username, name, email, password, role, trainer_id, is_admin, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        normalizedUsername,
        name,
        normalizedEmail,
        password,
        role,
        trainerId,
        isAdmin ? 1 : 0,
        isActive ? 1 : 0,
      ],
    );

    return {
      id: result.insertId,
      username: normalizedUsername,
      name,
      email: normalizedEmail,
      role,
      trainer_id: trainerId,
      is_admin: Boolean(isAdmin),
      is_active: Boolean(isActive),
    };
  } catch (error) {
    if (
      error?.code === "ER_DUP_ENTRY" ||
      /duplicate|unique/i.test(error.message || "")
    ) {
      const duplicateError = new Error("User already exists");
      duplicateError.code = "ER_DUP_ENTRY";
      throw duplicateError;
    }

    console.error("User.createUser database insert failed:", error.message);
    throw error;
  }
}

async function findByEmail(email) {
  const normalizedEmail = String(email).trim().toLowerCase();
  try {
    const [rows] = await query("SELECT * FROM users WHERE email = ? LIMIT 1", [
      normalizedEmail,
    ]);
    return rows[0] || null;
  } catch (error) {
    return memoryUsers.find((user) => user.email === normalizedEmail) || null;
  }
}

async function findByUsername(username) {
  const normalizedUsername = normalizeUsername(username);
  if (!normalizedUsername) {
    return null;
  }

  try {
    const [rows] = await query(
      "SELECT * FROM users WHERE username = ? LIMIT 1",
      [normalizedUsername],
    );
    return rows[0] || null;
  } catch (error) {
    return memoryUsers.find((user) => user.username === normalizedUsername) || null;
  }
}

async function findById(id) {
  const normalizedId = Number(id);

  try {
    const [rows] = await query("SELECT * FROM users WHERE id = ? LIMIT 1", [
      normalizedId,
    ]);
    return rows[0] || null;
  } catch (error) {
    const user = memoryUsers.find((item) => item.id === normalizedId);
    return user ? toUserRecord(user) : null;
  }
}

async function listUsers({
  search = "",
  role = null,
  limit = 20,
  offset = 0,
} = {}) {
  try {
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
  } catch (error) {
    return memoryUsers
      .filter((user) => {
        const matchesSearch =
          !search ||
          user.name.includes(search) ||
          user.email.includes(search) ||
          String(user.username || "").includes(search);
        const matchesRole = !role || user.role === role;
        return matchesSearch && matchesRole;
      })
      .slice(Number(offset), Number(offset) + Number(limit));
  }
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
    `SELECT u.id, u.username, u.name, u.email, u.role, u.trainer_id, u.is_active, u.created_at,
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
  try {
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
        const error = new Error("Username already exists");
        error.code = "ER_DUP_ENTRY";
        throw error;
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
    const [result] = await query(
      `UPDATE users SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );
    return result.affectedRows > 0;
  } catch (error) {
    const user = memoryUsers.find((item) => item.id === Number(userId));
    if (!user) {
      return false;
    }

    if (updates.name) user.name = updates.name;
    if (updates.username) user.username = normalizeUsername(updates.username);
    if (updates.email) user.email = String(updates.email).trim().toLowerCase();
    if (updates.role) user.role = updates.role;
    if (updates.trainer_id !== undefined) user.trainer_id = updates.trainer_id;
    if (updates.is_admin !== undefined)
      user.is_admin = Boolean(updates.is_admin);
    if (updates.is_active !== undefined)
      user.is_active = Boolean(updates.is_active);

    return true;
  }
}

async function updateWeightUnit(userId, weightUnit) {
  const [result] = await query("UPDATE users SET weight_unit = ? WHERE id = ?", [
    weightUnit,
    userId,
  ]);
  return result.affectedRows > 0;
}

async function updatePasswordById(userId, passwordHash) {
  try {
    const [result] = await query("UPDATE users SET password = ? WHERE id = ?", [
      passwordHash,
      userId,
    ]);
    return result.affectedRows > 0;
  } catch (error) {
    const user = memoryUsers.find((item) => item.id === Number(userId));
    if (!user) {
      return false;
    }
    user.password = passwordHash;
    return true;
  }
}

async function deleteUserById(userId) {
  const normalizedId = Number(userId);

  try {
    const [result] = await query("DELETE FROM users WHERE id = ?", [normalizedId]);
    return result.affectedRows > 0;
  } catch (error) {
    const index = memoryUsers.findIndex((item) => item.id === normalizedId);
    if (index === -1) {
      return false;
    }

    memoryUsers.splice(index, 1);
    return true;
  }
}

module.exports = {
  createUser,
  findByEmail,
  findByUsername,
  findById,
  listUsers,
  listUsersWithStats,
  updateUserById,
  updatePasswordById,
  updateWeightUnit,
  deleteUserById,
  normalizeUsername,
  buildFallbackUsername,
};
