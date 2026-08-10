const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  listExercises,
  createExercise,
  getExercise,
  updateExercise,
  deleteExercise,
} = require("../controllers/exerciseController");

const router = express.Router();

router.get("/", authenticate, requireRole("trainer"), listExercises);
router.post("/", authenticate, requireRole("trainer"), createExercise);
router.get("/:id", authenticate, requireRole("trainer"), getExercise);
router.put("/:id", authenticate, requireRole("trainer"), updateExercise);
router.delete("/:id", authenticate, requireRole("trainer"), deleteExercise);

module.exports = router;
