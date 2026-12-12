const { verifyToken } = require("../utils/jwt");
const { AUTH_COOKIE, readCookie } = require("../utils/authCookie");
const User = require("../models/User");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function getEffectiveRole(user) {
  return user?.role === "admin" || Boolean(user?.is_admin)
    ? "admin"
    : user?.role || "client";
}

// The browser sends the token as an httpOnly cookie; API tools may still send
// "Authorization: Bearer <token>".
function readToken(req) {
  const cookieToken = readCookie(req, AUTH_COOKIE);
  if (cookieToken) return { token: cookieToken, fromCookie: true };
  const authHeader = req.headers.authorization || "";
  return {
    token: authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null,
    fromCookie: false,
  };
}

// CSRF guard for cookie sign-ins: a page on another site can submit a plain
// HTML form to this server, but it cannot send a JSON request without the
// browser's CORS check. So changes made with the cookie must be JSON.
// (The header is checked directly: req.is() ignores body-less requests like DELETE.)
function isCrossSiteFormRisk(req, fromCookie) {
  const contentType = String(req.headers["content-type"] || "").toLowerCase();
  return fromCookie && !SAFE_METHODS.has(req.method) && !contentType.startsWith("application/json");
}

async function authenticate(req, res, next) {
  try {
    const { token, fromCookie } = readToken(req);

    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication token required" });
    }
    if (isCrossSiteFormRisk(req, fromCookie)) {
      return res
        .status(403)
        .json({ success: false, message: "Requests that change data must be sent as JSON" });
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
  getEffectiveRole,
  authenticate,
  requireRole,
};
