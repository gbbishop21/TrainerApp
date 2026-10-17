const { hashPassword, comparePassword } = require("../utils/password");
const { signToken } = require("../utils/jwt");
const User = require("../models/User");

function getEffectiveRole(user) {
  return user?.role === "admin" || Boolean(user?.is_admin)
    ? "admin"
    : user?.role || "client";
}

async function register(req, res, next) {
  try {
    const {
      name,
      email,
      password,
      role = "client",
      username,
      trainer_username,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required",
      });
    }

    if (!["client", "trainer"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Registration is only available for clients and trainers",
      });
    }

    if (role === "trainer" && !String(username || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Username is required for trainer accounts",
      });
    }

    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res
        .status(409)
        .json({ success: false, message: "User already exists" });
    }

    let trainerId = null;
    if (role === "client") {
      if (!String(trainer_username || "").trim()) {
        return res.status(400).json({
          success: false,
          message: "Trainer username is required for client registration",
        });
      }

      const trainer = await User.findByUsername(trainer_username);
      if (!trainer || trainer.role !== "trainer") {
        return res.status(404).json({
          success: false,
          message: "Trainer username not found",
        });
      }

      trainerId = trainer.id;
    }

    const newUser = await User.createUser({
      name,
      username,
      email,
      password: hashPassword(password),
      role,
      trainerId,
    });

    const effectiveRole = getEffectiveRole(newUser);
    const token = signToken({ id: newUser.id, role: effectiveRole });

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
        },
        token,
      },
    });
  } catch (error) {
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
    let user = await User.findByEmail(normalizedEmail);

    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid credentials" });
    }

    const isValidPassword = comparePassword(password, user.password);
    if (!isValidPassword) {
      return res
        .status(401)
        .json({ success: false, message: "Invalid credentials" });
    }

    if (user.is_active !== undefined && !user.is_active) {
      return res.status(403).json({
        success: false,
        message: "This account has been deactivated. Contact an administrator.",
      });
    }

    const effectiveRole = getEffectiveRole(user);
    const token = signToken({ id: user.id, role: effectiveRole });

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
        },
        token,
      },
    });
  } catch (error) {
    next(error);
  }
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

module.exports = {
  register,
  login,
  updatePreferences,
};
