// Account field rules shared by self-registration, trainer-created clients,
// and the admin panel. Each check returns an error message or null.
const crypto = require("crypto");

const MIN_PASSWORD_LENGTH = 8;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,30}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkName(name) {
  if (!name) return "Name is required";
  if (name.length > 100) return "Name must be 100 characters or fewer";
  return null;
}

function checkEmail(email) {
  if (!email) return "Email is required";
  if (email.length > 255 || !EMAIL_PATTERN.test(email)) return "Enter a valid email address";
  return null;
}

function checkPassword(password) {
  if (!password) return "Password is required";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  return null;
}

function checkUsername(username) {
  if (!USERNAME_PATTERN.test(username)) {
    return "Username must be 3–30 characters using letters, numbers, dots, dashes, or underscores";
  }
  return null;
}

// Readable temporary password for trainer-created accounts, e.g. "Kp7m-Qx3w-Rt9z".
function generateTemporaryPassword() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.randomBytes(12);
  const chars = [...bytes].map((byte) => alphabet[byte % alphabet.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)].map((group) => group.join("")).join("-");
}

module.exports = {
  MIN_PASSWORD_LENGTH,
  checkName,
  checkEmail,
  checkPassword,
  checkUsername,
  generateTemporaryPassword,
};
