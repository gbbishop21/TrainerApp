const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const {
  dashboard,
  listSessions,
  createClient,
  listClients,
  getClient,
  updateClient,
  deleteClient,
} = require("../controllers/trainerController");

const router = express.Router();

router.get("/dashboard", authenticate, requireRole("trainer"), dashboard);
router.get("/sessions", authenticate, requireRole("trainer"), listSessions);
router.post("/clients", authenticate, requireRole("trainer"), createClient);
router.get("/clients", authenticate, requireRole("trainer"), listClients);
router.get("/clients/:id", authenticate, requireRole("trainer"), getClient);
router.put("/clients/:id", authenticate, requireRole("trainer"), updateClient);
router.delete(
  "/clients/:id",
  authenticate,
  requireRole("trainer"),
  deleteClient,
);

module.exports = router;
