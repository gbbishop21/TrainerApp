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

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
// Default admin account. Created on first start; set ADMIN_EMAIL and
// ADMIN_PASSWORD in the environment to choose its login. The password is only
// overwritten when ADMIN_RESET_PASSWORD=true, or when the stored hash is not a
// real bcrypt hash (e.g. the placeholder in database/seed.sql).
async function initializeDefaultAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@example.com").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe123";
  const adminUsername = process.env.ADMIN_USERNAME || "admin";

  if (!process.env.ADMIN_PASSWORD) {
    console.warn("ADMIN_PASSWORD is not set; the default admin uses the built-in default password. Set ADMIN_PASSWORD in production.");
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
  console.warn("JWT_SECRET is not set; sign-in tokens use an insecure default. Set JWT_SECRET in production.");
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
