const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  dashboard,
  joinTrainer,
  listAssignments,
  listProgress,
  createProgress,
  listSessions,
  createSession,
  stats,
} = require("../controllers/clientController");
const {
  getClientFeedback,
  postClientFeedback,
} = require("../controllers/feedbackController");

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
router.get("/sessions", authenticate, requireRole("client"), listSessions);
router.post("/sessions", authenticate, requireRole("client"), createSession);
router.post("/trainer", authenticate, requireRole("client"), joinTrainer);
router.get("/stats", authenticate, requireRole("client"), stats);
router.get("/assignments/:id/feedback", authenticate, requireRole("client"), getClientFeedback);
router.post("/assignments/:id/feedback", authenticate, requireRole("client"), postClientFeedback);

module.exports = router;
