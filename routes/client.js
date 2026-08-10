const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  dashboard,
  listAssignments,
  listProgress,
  createProgress,
} = require("../controllers/clientController");

const router = express.Router();

router.get("/dashboard", authenticate, requireRole("client"), dashboard);
router.get(
  "/assignments",
  authenticate,
  requireRole("client"),
  listAssignments,
);
router.get("/progress", authenticate, requireRole("client"), listProgress);
router.post("/progress", authenticate, requireRole("client"), createProgress);

module.exports = router;
