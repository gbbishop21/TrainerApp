const path = require("path");
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const routes = require("./routes");
const errorHandler = require("./middleware/errorHandler");
const { getStatusMessage, bootstrapDatabase } = require("./config/database");
const User = require("./models/User");
const { hashPassword } = require("./utils/password");

const app = express();

const PORT = process.env.PORT ? Number(process.env.PORT) : 3002;

// Behind a hosting proxy (Railway), req.ip must come from X-Forwarded-For so
// the login rate limit counts real visitors, not the proxy. TRUST_PROXY
// overrides the default (1 proxy hop in production, none otherwise).
const trustProxy = process.env.TRUST_PROXY ?? (process.env.NODE_ENV === "production" ? "1" : "false");
app.set("trust proxy", /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy === "true");

// The dashboards are served from this same server, so the browser needs no
// CORS permission. Other sites are only allowed when listed in CORS_ORIGINS
// (comma-separated, e.g. "https://admin.example.com").
const corsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
if (corsOrigins.length) {
  app.use(cors({ origin: corsOrigins, credentials: true }));
}
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
// Admin account from the environment. Created on start only when both
// ADMIN_EMAIL and ADMIN_PASSWORD are set; there is no built-in login. The
// password is only overwritten when ADMIN_RESET_PASSWORD=true, or when the
// stored hash is not a real bcrypt hash (e.g. the placeholder in database/seed.sql).
async function initializeDefaultAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  const adminUsername = process.env.ADMIN_USERNAME || "admin";

  if (!adminEmail || !adminPassword) {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set; skipping admin account setup.");
    return;
  }

  const existing = await User.findByEmail(adminEmail);
  if (!existing) {
    await User.createUser({
      name: process.env.ADMIN_NAME || "System Admin",
      username: adminUsername,
      email: adminEmail,
      password: hashPassword(adminPassword),
      role: "admin",
      isAdmin: true,
      isActive: true,
    });
    console.log(`Created default admin user: ${adminEmail}`);
    return;
  }

  const placeholderHash = !/^\$2[aby]\$\d{2}\$.{53}$/.test(existing.password || "");
  const forceReset = process.env.ADMIN_RESET_PASSWORD === "true";
  if (placeholderHash || forceReset) {
    await User.updatePasswordById(existing.id, hashPassword(adminPassword));
    console.log(`Reset password for admin user ${adminEmail}${forceReset ? " (ADMIN_RESET_PASSWORD=true; remove it after signing in)" : " (stored hash was a placeholder)"}`);
  }
  if (existing.role !== "admin" || !existing.is_active) {
    await User.updateUserById(existing.id, { role: "admin", is_admin: true, is_active: true });
    console.log(`Restored admin role/active status for ${adminEmail}`);
  }
}

if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
  console.warn("JWT_SECRET is not set; using a random secret for this run, so everyone is signed out when the server restarts. Set JWT_SECRET in production.");
}

// Database first (tables, columns, data fixes), then the admin account.
const ready = bootstrapDatabase()
  .then(initializeDefaultAdmin)
  .then(() => console.log("Database ready"))
  .catch((error) => {
    console.error(
      "Database startup failed; sign-in will not work until this is fixed.",
      getStatusMessage(),
      error,
    );
  });
app.locals.ready = ready;

app.use("/", routes);
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
    console.log(getStatusMessage());
  });
}

module.exports = app;
