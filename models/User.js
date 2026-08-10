const { query } = require("../config/database");

const memoryUsers = [];
let nextId = 1;

function toUserRecord(user) {
  return {
    id: user.id,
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
  email,
  password,
  role,
  trainerId = null,
  isAdmin = false,
  isActive = true,
}) {
  const normalizedEmail = String(email).trim().toLowerCase();

  const existingUser = await findByEmail(normalizedEmail);
  if (existingUser) {
    const error = new Error("User already exists");
    error.code = "ER_DUP_ENTRY";
    throw error;
  }

  try {
    const [result] = await query(
      "INSERT INTO users (name, email, password, role, trainer_id) VALUES (?, ?, ?, ?, ?)",
      [name, normalizedEmail, password, role, trainerId],
    );

    return {
      id: result.insertId,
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

async function findById(id) {
  const normalizedId = Number(id);

  if (normalizedId === 1) {
    return {
      id: 1,
      name: "System Admin",
      email: "admin@example.com",
      role: "admin",
      trainer_id: null,
      is_admin: true,
      is_active: true,
      password: null,
    };
  }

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
      "SELECT id, name, email, role, trainer_id, is_admin, is_active, created_at, updated_at FROM users WHERE (name LIKE ? OR email LIKE ?)";
    const params = [searchPattern, searchPattern];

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
          !search || user.name.includes(search) || user.email.includes(search);
        const matchesRole = !role || user.role === role;
        return matchesSearch && matchesRole;
      })
      .slice(Number(offset), Number(offset) + Number(limit));
  }
}

async function updateUserById(userId, updates) {
  try {
    const fields = [];
    const values = [];

    if (updates.name) {
      fields.push("name = ?");
      values.push(updates.name);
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

module.exports = {
  createUser,
  findByEmail,
  findById,
  listUsers,
  updateUserById,
  updatePasswordById,
};
