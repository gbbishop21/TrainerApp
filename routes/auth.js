const express = require("express");
const { authenticate } = require("../middleware/auth");
const {
  register,
  login,
  updatePreferences,
} = require("../controllers/authController");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.put("/preferences", authenticate, updatePreferences);

module.exports = router;
