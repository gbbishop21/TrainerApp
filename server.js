const path = require("path");
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const routes = require("./routes");
const errorHandler = require("./middleware/errorHandler");
const {
  getStatusMessage,
  ensureUserTableSupport,
  ensureTrainingSupport,
} = require("./config/database");
const User = require("./models/User");
const { hashPassword } = require("./utils/password");

const app = express();

const PORT = process.env.PORT ? Number(process.env.PORT) : 3002;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
ensureUserTableSupport()
  .then(ensureTrainingSupport)
  .catch((error) => {
    console.warn("Database initialization warning:", error.message);
  });

async function initializeDefaultAdmin() {
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@example.com")
    .trim()
    .toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe123";
  const adminUsername = process.env.ADMIN_USERNAME || "admin";

  try {
    const existing = await User.findByEmail(adminEmail);
    if (existing) {
      return;
    }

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
  } catch (error) {
    console.warn("Unable to create default admin user:", error.message);
  }
}

initializeDefaultAdmin().catch((error) => {
  console.warn("Admin bootstrap warning:", error.message);
});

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
