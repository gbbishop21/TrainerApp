const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get(
  "/dashboard",
  authenticate,
  requireRole("trainer", "client"),
  (req, res) => {
    res.json({
      success: true,
      message: "Dashboard access granted",
      data: { user: req.user },
    });
  },
);

module.exports = router;
