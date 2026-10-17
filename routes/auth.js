const express = require("express");
const { authenticate } = require("../middleware/auth");
const {
  lookupTrainerCode,
  register,
  login,
  updatePreferences,
} = require("../controllers/authController");

const router = express.Router();

router.post("/register", register);
router.get("/trainer-code/:code", lookupTrainerCode);
router.post("/login", login);
router.put("/preferences", authenticate, updatePreferences);

module.exports = router;
