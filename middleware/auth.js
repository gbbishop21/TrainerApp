const { verifyToken } = require("../utils/jwt");
const User = require("../models/User");

function getEffectiveRole(user) {
  return user?.role === "admin" || Boolean(user?.is_admin)
    ? "admin"
    : user?.role || "client";
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication token required" });
    }

    const payload = verifyToken(token);
    const user = await User.findById(payload.id);

    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "User not found" });
    }
    if (user.is_active !== undefined && !user.is_active) {
      return res
        .status(401)
        .json({ success: false, message: "Account deactivated" });
    }

    const effectiveRole = getEffectiveRole(user);
    req.user = {
      ...user,
      role: effectiveRole,
      is_admin: Boolean(user.is_admin) || effectiveRole === "admin",
    };
    next();
  } catch (error) {
    return res
      .status(401)
      .json({ success: false, message: "Invalid or expired token" });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required" });
    }

    const effectiveRole = getEffectiveRole(req.user);
    req.user.role = effectiveRole;

    if (!roles.includes(effectiveRole)) {
      return res.status(403).json({ success: false, message: "Forbidden" });
    }

    next();
  };
}

module.exports = {
  authenticate,
  requireRole,
};
