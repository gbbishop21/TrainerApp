const express = require("express");
const authRoutes = require("./auth");
const protectedRoutes = require("./protected");
const trainerRoutes = require("./trainer");
const exerciseRoutes = require("./exercises");
const workoutRoutes = require("./workouts");
const clientRoutes = require("./client");
const adminRoutes = require("./admin");
const healthRoutes = require("./health");

const router = express.Router();

router.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "trainer-management-api",
  });
});

router.use("/health-check", healthRoutes);
router.use("/auth", authRoutes);
router.use("/protected", protectedRoutes);
router.use("/trainer", trainerRoutes);
router.use("/exercises", exerciseRoutes);
router.use("/workouts", workoutRoutes);
router.use("/client", clientRoutes);
router.use("/admin", adminRoutes);

module.exports = router;
