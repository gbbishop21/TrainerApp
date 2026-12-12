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

// A manually logged lift. Allows one day of slack on the date for timezone differences.
function checkPersonalRecord({ exerciseName, reps, weightKg, recordDate, notes }) {
  if (!exerciseName) return "Exercise is required";
  if (exerciseName.length > 150) return "Exercise name must be 150 characters or fewer";
  if (!Number.isInteger(reps) || reps < 1 || reps > 50) return "Reps must be a whole number from 1 to 50";
  if (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 1000) return "Weight must be greater than 0 and at most 1000 kg";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(recordDate || "") || Number.isNaN(Date.parse(recordDate))) {
    return "Enter a valid date";
  }
  if (Date.parse(recordDate) > Date.now() + 24 * 60 * 60 * 1000) return "Date can't be in the future";
  if (notes && notes.length > 500) return "Notes must be 500 characters or fewer";
  return null;
}

<<<<<<< Updated upstream
// Bodyweight/body-fat entries; weights are in kg and fit DECIMAL(5,2).
function checkProgressLog({ logDate, weightKg, bodyFatPct, goalWeightKg, notes }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(logDate || "") || Number.isNaN(Date.parse(logDate))) {
    return "Enter a valid date";
  }
  if (Date.parse(logDate) > Date.now() + 24 * 60 * 60 * 1000) return "Date can't be in the future";
  if (weightKg === null && bodyFatPct === null) return "Enter a bodyweight or body fat percentage";
  if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg >= 1000)) {
    return "Bodyweight must be greater than 0 and under 1000 kg";
  }
  if (bodyFatPct !== null && (!Number.isFinite(bodyFatPct) || bodyFatPct < 0 || bodyFatPct > 100)) {
    return "Body fat must be between 0 and 100%";
  }
  if (goalWeightKg !== null && (!Number.isFinite(goalWeightKg) || goalWeightKg <= 0 || goalWeightKg >= 1000)) {
    return "Goal weight must be greater than 0 and under 1000 kg";
  }
  if (notes && notes.length > 500) return "Notes must be 500 characters or fewer";
=======
// A body-stats entry. Weight and body fat are optional, but must be sensible when given.
function checkProgressLog({ logDate, weightKg, bodyFatPct }) {
  if (!logDate) return "Date is required";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(logDate) || Number.isNaN(Date.parse(logDate))) {
    return "Enter a valid date";
  }
  if (Date.parse(logDate) > Date.now() + 24 * 60 * 60 * 1000) return "Date can't be in the future";
  if (weightKg !== null && (!Number.isFinite(weightKg) || weightKg <= 0 || weightKg > 1000)) {
    return "Weight must be greater than 0 and at most 1000 kg";
  }
  if (bodyFatPct !== null && (!Number.isFinite(bodyFatPct) || bodyFatPct <= 0 || bodyFatPct > 100)) {
    return "Body fat must be greater than 0 and at most 100%";
  }
>>>>>>> Stashed changes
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
  checkPersonalRecord,
  checkProgressLog,
  generateTemporaryPassword,
};
