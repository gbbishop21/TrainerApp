// Admin panel API: every route needs a signed-in admin. The logic lives in
// controllers/adminController.js.
const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const admin = require("../controllers/adminController");

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

// Wraps a handler so thrown errors reach the error middleware, and duplicate
// email/username errors come back as 409 instead of 500.
function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") {
        return fail(res, 409, error.message || "Email or username already exists");
      }
      next(error);
    }
  };
}

const router = express.Router();
router.use(authenticate, requireRole("admin"));

// Overview & analytics
router.get("/dashboard", handle(admin.dashboard));
router.get("/analytics", handle(admin.analytics));
router.get("/analytics/strength", handle(admin.strengthTrend));

// Users
router.get("/users", handle(admin.listUsers));
router.post("/users", handle(admin.createUser));
router.get("/users/:id", handle(admin.getUser));
router.put("/users/:id", handle(admin.updateUser));
router.put("/users/:id/password", handle(admin.resetPassword));
router.delete("/users/:id", handle(admin.deleteUser));

// Programs
router.get("/programs", handle(admin.listPrograms));
router.get("/programs/:id", handle(admin.getProgram));
router.put("/programs/:id", handle(admin.updateProgram));
router.delete("/programs/:id", handle(admin.deleteProgram));

// Assignments
router.get("/assignments", handle(admin.listAssignments));
router.put("/assignments/:id", handle(admin.updateAssignment));
router.delete("/assignments/:id", handle(admin.deleteAssignment));

// Exercises
router.get("/exercises", handle(admin.listExercises));
router.delete("/exercises/:id", handle(admin.deleteExercise));

// Logged sessions
router.get("/sessions", handle(admin.listSessions));
router.delete("/sessions/:id", handle(admin.deleteSession));

module.exports = router;
