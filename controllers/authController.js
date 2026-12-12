const { hashPassword, comparePassword } = require("../utils/password");
const { signToken } = require("../utils/jwt");
const { setAuthCookie, clearAuthCookie } = require("../utils/authCookie");
const { createAttemptLimiter } = require("../utils/rateLimit");
const User = require("../models/User");
const { formatTrainerCode } = require("../utils/trainerCode");
const {
  checkName,
  checkEmail,
  checkPassword,
  checkUsername,
} = require("../utils/validation");

function getEffectiveRole(user) {
  return user?.role === "admin" || Boolean(user?.is_admin)
    ? "admin"
    : user?.role || "client";
}

function badRequest(res, status, message) {
  return res.status(status).json({ success: false, message });
}

// Failed sign-ins are limited per email+IP (stops guessing one account's
// password) and per IP (stops one machine trying many accounts).
const FIFTEEN_MINUTES = 15 * 60 * 1000;
const accountLimiter = createAttemptLimiter({ max: 10, windowMs: FIFTEEN_MINUTES });
const ipLimiter = createAttemptLimiter({ max: 50, windowMs: FIFTEEN_MINUTES });

function tooManyAttempts(res, seconds) {
  res.set("Retry-After", String(seconds));
  const minutes = Math.ceil(seconds / 60);
  return badRequest(
    res,
    429,
    `Too many failed sign-in attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
  );
}

// Public: what a client sees when they type a trainer code at sign-up.
async function lookupTrainerCode(req, res, next) {
  try {
    const trainer = await User.findTrainerByCode(req.params.code);
    if (!trainer) {
      return badRequest(res, 404, "No trainer found with that code");
    }
    return res.json({
      success: true,
      data: {
        trainer: {
          name: trainer.name,
          username: trainer.username,
          code: formatTrainerCode(trainer.trainer_code),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

async function register(req, res, next) {
  try {
    // Coerce everything to strings so unexpected JSON types can't reach
    // bcrypt or the database (both throw 500s on them).
    const name = String(req.body.name ?? "").trim();
    const email = String(req.body.email ?? "").trim().toLowerCase();
    const password = String(req.body.password ?? "");
    const role = String(req.body.role ?? "client");
    const username = String(req.body.username ?? "").trim();
    const trainerCode = String(req.body.trainer_code ?? "").trim();
    // Older clients joined by trainer username; still accepted.
    const trainerUsername = String(req.body.trainer_username ?? "").trim().replace(/^@/, "");

    if (!name || !email || !password) {
      return badRequest(res, 400, "Name, email, and password are required");
    }

    if (!["client", "trainer"].includes(role)) {
      return badRequest(res, 400, "Registration is only available for clients and trainers");
    }

    const fieldError = checkName(name) || checkEmail(email);
    if (fieldError) {
      return badRequest(res, 400, fieldError);
    }

    if (role === "trainer") {
      if (!username) {
        return badRequest(res, 400, "Username is required for trainer accounts");
      }
      // Saved exactly as typed (no silent rewriting) so it matches what the trainer chose.
      const usernameError = checkUsername(username);
      if (usernameError) {
        return badRequest(res, 400, usernameError);
      }
    }

    if (role === "client" && !trainerCode && !trainerUsername) {
      return badRequest(res, 400, "Enter your trainer's code to join them");
    }

    const passwordError = checkPassword(password);
    if (passwordError) {
      return badRequest(res, 400, passwordError);
    }

    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return badRequest(res, 409, "An account with this email already exists");
    }

    if (role === "trainer" && (await User.findByUsername(username))) {
      return badRequest(res, 409, "That username is taken. Try another one");
    }

    let trainerId = null;
    if (role === "client") {
      const trainer = trainerCode
        ? await User.findTrainerByCode(trainerCode)
        : await User.findByUsername(trainerUsername);
      if (!trainer || trainer.role !== "trainer" || trainer.is_active === 0 || trainer.is_active === false) {
        return badRequest(
          res,
          404,
          trainerCode ? "No trainer found with that code. Check it with your trainer" : "No trainer found with that username",
        );
      }
      trainerId = trainer.id;
    }

    const newUser = await User.createUser({
      name,
      username: role === "trainer" ? username : "",
      email,
      password: hashPassword(password),
      role,
      trainerId,
    });

    const effectiveRole = getEffectiveRole(newUser);
    setAuthCookie(res, signToken({ id: newUser.id, role: effectiveRole }));

    return res.status(201).json({
      success: true,
      message:
        role === "trainer"
          ? "Trainer registered successfully"
          : "Client registered successfully",
      data: {
        user: {
          ...newUser,
          role: effectiveRole,
          is_admin: effectiveRole === "admin",
          is_active:
            newUser.is_active !== undefined ? Boolean(newUser.is_active) : true,
          trainer_code: formatTrainerCode(newUser.trainer_code),
        },
      },
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return badRequest(res, 409, "That email or username is already in use");
    }
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Email and password are required" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const accountKey = `${req.ip}|${normalizedEmail}`;
    const waitSeconds = Math.max(accountLimiter.retryAfter(accountKey), ipLimiter.retryAfter(req.ip));
    if (waitSeconds) {
      return tooManyAttempts(res, waitSeconds);
    }

    const user = await User.findByEmail(normalizedEmail);
    if (!user || !comparePassword(String(password), user.password)) {
      accountLimiter.recordFailure(accountKey);
      ipLimiter.recordFailure(req.ip);
      return res
        .status(401)
        .json({ success: false, message: "Invalid credentials" });
    }
    accountLimiter.reset(accountKey);

    if (user.is_active !== undefined && !user.is_active) {
      return res.status(403).json({
        success: false,
        message: "This account has been deactivated. Contact an administrator.",
      });
    }

    const effectiveRole = getEffectiveRole(user);
    setAuthCookie(res, signToken({ id: user.id, role: effectiveRole }));

    return res.json({
      success: true,
      message: "Login successful",
      data: {
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          email: user.email,
          role: effectiveRole,
          trainer_id: user.trainer_id,
          is_admin: effectiveRole === "admin",
          is_active:
            user.is_active !== undefined ? Boolean(user.is_active) : true,
          weight_unit: user.weight_unit || "kg",
          must_change_password: Boolean(user.must_change_password),
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// Clears the sign-in cookie. Safe to call when already signed out.
function logout(req, res) {
  clearAuthCookie(res);
  return res.json({ success: true, message: "Signed out" });
}

async function updatePreferences(req, res, next) {
  try {
    const { weight_unit } = req.body;
    if (!["kg", "lb"].includes(weight_unit)) {
      return res
        .status(400)
        .json({ success: false, message: "weight_unit must be kg or lb" });
    }

    await User.updateWeightUnit(req.user.id, weight_unit);
    return res.json({
      success: true,
      message: "Preferences saved",
      data: { weight_unit },
    });
  } catch (error) {
    next(error);
  }
}

async function changePassword(req, res, next) {
  try {
    const currentPassword = String(req.body.current_password ?? "");
    const newPassword = String(req.body.new_password ?? "");

    const user = await User.findById(req.user.id);
    if (!currentPassword || !comparePassword(currentPassword, user.password)) {
      return badRequest(res, 400, "Your current password is incorrect");
    }
    const passwordError = checkPassword(newPassword);
    if (passwordError) {
      return badRequest(res, 400, passwordError);
    }
    if (comparePassword(newPassword, user.password)) {
      return badRequest(res, 400, "Choose a password different from your current one");
    }

    await User.updatePasswordById(user.id, hashPassword(newPassword));
    return res.json({ success: true, message: "Password updated" });
  } catch (error) {
    next(error);
  }
}

async function changeUsername(req, res, next) {
  try {
    const username = String(req.body.username ?? "").trim().replace(/^@/, "");
    const usernameError = checkUsername(username);
    if (usernameError) {
      return badRequest(res, 400, usernameError);
    }

    const normalized = User.normalizeUsername(username);
    if (normalized === req.user.username) {
      return badRequest(res, 400, "That's already your username");
    }
    const owner = await User.findByUsername(normalized);
    if (owner && Number(owner.id) !== Number(req.user.id)) {
      return badRequest(res, 409, "That username is taken. Try another one");
    }

    await User.updateUserById(req.user.id, { username: normalized });
    return res.json({
      success: true,
      message: "Username updated",
      data: { username: normalized },
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return badRequest(res, 409, "That username is taken. Try another one");
    }
    next(error);
  }
}

module.exports = {
  changePassword,
  changeUsername,
  lookupTrainerCode,
  register,
  login,
  logout,
  updatePreferences,
};
