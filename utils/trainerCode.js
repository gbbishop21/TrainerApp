// Trainer join codes: 6 characters from an alphabet without look-alikes
// (no 0/O, 1/I/L), shown to people as "ABC-123" and stored without the dash.
const crypto = require("crypto");

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

function generateTrainerCode() {
  const bytes = crypto.randomBytes(CODE_LENGTH);
  let code = "";
  for (const byte of bytes) {
    code += ALPHABET[byte % ALPHABET.length];
  }
  return code;
}

// Accepts what people type ("abc-123", " ABC 123 ") and returns "ABC123".
function normalizeTrainerCode(value) {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function formatTrainerCode(code) {
  return code ? `${code.slice(0, 3)}-${code.slice(3)}` : null;
}

module.exports = { generateTrainerCode, normalizeTrainerCode, formatTrainerCode, CODE_LENGTH };
