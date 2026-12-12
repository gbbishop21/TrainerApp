const express = require("express");
const { authenticate } = require("../middleware/auth");
const {
  changePassword,
  changeUsername,
  lookupTrainerCode,
  register,
  login,
  logout,
  updatePreferences,
} = require("../controllers/authController");

const router = express.Router();

router.post("/register", register);
router.get("/trainer-code/:code", lookupTrainerCode);
router.post("/login", login);
router.post("/logout", logout);

// Signing in is POST-only. A GET here means someone opened the URL directly
// or a redirect (e.g. http -> https) turned the POST into a GET.
router.get(["/login", "/register"], (req, res) => {
  if (req.accepts(["html", "json"]) === "html") {
    return res.redirect(302, "/#login");
  }
  return res.status(405).set("Allow", "POST").json({
    success: false,
    message: `Use POST to ${req.baseUrl}${req.path}. If you sent a POST, a redirect (often http:// to https://) changed it to GET; call the https:// address directly.`,
  });
});
router.put("/preferences", authenticate, updatePreferences);
router.put("/password", authenticate, changePassword);
router.put("/username", authenticate, changeUsername);

module.exports = router;
