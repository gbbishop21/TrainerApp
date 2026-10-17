const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  listPrograms,
  createProgram,
  getProgram,
  updateProgram,
  deleteProgram,
  createWorkout,
  updateWorkout,
  deleteWorkout,
  addExerciseToProgram,
  updateProgramExercise,
  removeProgramExercise,
  assignProgram,
  listAssignments,
  updateSharing,
  listSharedLibrary,
  getSharedProgram,
  copySharedProgram,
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
  "/programs/:id/workouts",
  authenticate,
  requireRole("trainer"),
  createWorkout,
);
router.put(
  "/programs/:id/workouts/:workoutId",
  authenticate,
  requireRole("trainer"),
  updateWorkout,
);
router.delete(
  "/programs/:id/workouts/:workoutId",
  authenticate,
  requireRole("trainer"),
  deleteWorkout,
);
router.post(
  "/programs/:id/exercises",
  authenticate,
  requireRole("trainer"),
  addExerciseToProgram,
);
router.put(
  "/programs/:id/exercises/:itemId",
  authenticate,
  requireRole("trainer"),
  updateProgramExercise,
);
router.delete(
  "/programs/:id/exercises/:itemId",
  authenticate,
  requireRole("trainer"),
  removeProgramExercise,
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

router.put("/programs/:id/sharing", authenticate, requireRole("trainer"), updateSharing);
router.get("/shared-programs", authenticate, requireRole("trainer"), listSharedLibrary);
router.get("/shared-programs/:id", authenticate, requireRole("trainer"), getSharedProgram);
router.post(
  "/shared-programs/:id/copy",
  authenticate,
  requireRole("trainer"),
  copySharedProgram,
);

module.exports = router;
