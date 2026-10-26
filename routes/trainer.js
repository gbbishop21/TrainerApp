const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  dashboard,
  regenerateCode,
  listSessions,
  createClient,
  listClients,
  getClient,
  updateClient,
  deleteClient,
} = require("../controllers/trainerController");
const {
  getTrainerFeedback,
  postTrainerFeedback,
} = require("../controllers/feedbackController");
const { trainerClientProgress } = require("../controllers/progressController");

const router = express.Router();

router.get("/dashboard", authenticate, requireRole("trainer"), dashboard);
router.post("/code", authenticate, requireRole("trainer"), regenerateCode);
router.get("/sessions", authenticate, requireRole("trainer"), listSessions);
router.post("/clients", authenticate, requireRole("trainer"), createClient);
router.get("/clients", authenticate, requireRole("trainer"), listClients);
router.get("/clients/:id", authenticate, requireRole("trainer"), getClient);
router.put("/clients/:id", authenticate, requireRole("trainer"), updateClient);
router.get("/clients/:id/progress", authenticate, requireRole("trainer"), trainerClientProgress);
router.delete(
  "/clients/:id",
  authenticate,
  requireRole("trainer"),
  deleteClient,
);
router.get("/assignments/:id/feedback", authenticate, requireRole("trainer"), getTrainerFeedback);
router.post("/assignments/:id/feedback", authenticate, requireRole("trainer"), postTrainerFeedback);

module.exports = router;
