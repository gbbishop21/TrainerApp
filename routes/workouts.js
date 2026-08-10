const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  listPrograms,
  createProgram,
  getProgram,
  updateProgram,
  deleteProgram,
  addExerciseToProgram,
  assignProgram,
  listAssignments,
} = require("../controllers/workoutController");

const router = express.Router();

router.get("/programs", authenticate, requireRole("trainer"), listPrograms);
router.post("/programs", authenticate, requireRole("trainer"), createProgram);
router.get("/programs/:id", authenticate, requireRole("trainer"), getProgram);
router.put(
  "/programs/:id",
  authenticate,
  requireRole("trainer"),
  updateProgram,
);
router.delete(
  "/programs/:id",
  authenticate,
  requireRole("trainer"),
  deleteProgram,
);
router.post(
  "/programs/:id/exercises",
  authenticate,
  requireRole("trainer"),
  addExerciseToProgram,
);
router.post(
  "/programs/:id/assign",
  authenticate,
  requireRole("trainer"),
  assignProgram,
);
router.get(
  "/assignments",
  authenticate,
  requireRole("trainer"),
  listAssignments,
);

module.exports = router;
