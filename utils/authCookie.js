// The sign-in token lives in an httpOnly cookie, so page scripts (and any
// injected script) can't read it. SameSite=Strict keeps the browser from
// sending it on requests that start on another site.
const AUTH_COOKIE = "trainerapp_token";
const MAX_AGE_MS = 8 * 60 * 60 * 1000; // matches the token lifetime in utils/jwt.js

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

function setAuthCookie(res, token) {
  res.cookie(AUTH_COOKIE, token, { ...cookieOptions(), maxAge: MAX_AGE_MS });
}

function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions());
}

// Reads one cookie from the raw Cookie header (no cookie-parser needed).
function readCookie(req, name) {
  const header = req.headers?.cookie || "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      try {
        return decodeURIComponent(part.slice(index + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

module.exports = { AUTH_COOKIE, setAuthCookie, clearAuthCookie, readCookie };
