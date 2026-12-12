const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const TOKEN_LIFETIME = "8h";

// The signing secret comes from JWT_SECRET. Without it, development uses a
// fixed value so sign-ins survive restarts. Production never uses a guessable
// secret: it generates a random one for this process instead, which keeps
// tokens unforgeable but signs everyone out whenever the server restarts.
let generatedSecret = null;

function getSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV !== "production") return "dev-secret";
  if (!generatedSecret) {
    generatedSecret = crypto.randomBytes(48).toString("hex");
  }
  return generatedSecret;
}

function signToken(payload) {
  return jwt.sign(payload, getSecret(), { expiresIn: TOKEN_LIFETIME });
}

function verifyToken(token) {
  return jwt.verify(token, getSecret());
}

module.exports = {
  TOKEN_LIFETIME,
  signToken,
  verifyToken,
};
