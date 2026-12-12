const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const message = document.getElementById("form-message");
const toggleButtons = document.querySelectorAll(".switch-btn");
const themeToggle = document.getElementById("theme-toggle");
const registerRole = document.getElementById("register-role");
const registerUsername = document.getElementById("register-username");
const registerTrainerCode = document.getElementById("register-trainer-code");
const trainerCodeResult = document.getElementById("trainer-code-result");
const registerUsernameRow = document.querySelector('[data-register-field="username"]');
const registerTrainerCodeRow = document.querySelector('[data-register-field="trainer_code"]');

function setMode(mode) {
  const isLogin = mode === "login";
  loginForm?.classList.toggle("hidden", !isLogin);
  registerForm?.classList.toggle("hidden", isLogin);

  toggleButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  if (message) {
    message.textContent = "";
  }

  if (!isLogin) {
    updateRegisterFields();
  }
}

function updateRegisterFields() {
  const role = registerRole?.value || "client";
  const isTrainer = role === "trainer";

  if (registerUsernameRow) {
    registerUsernameRow.classList.toggle("hidden", !isTrainer);
  }
  if (registerTrainerCodeRow) {
    registerTrainerCodeRow.classList.toggle("hidden", isTrainer);
  }

  if (registerUsername) {
    registerUsername.required = isTrainer;
  }
  if (registerTrainerCode) {
    registerTrainerCode.required = !isTrainer;
  }
}

toggleButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

document.querySelectorAll("[data-auth-mode]").forEach((link) => {
  link.addEventListener("click", () => setMode(link.dataset.authMode));
});

if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll("svg.figure").forEach((svg) => svg.pauseAnimations());
}

registerRole?.addEventListener("change", updateRegisterFields);

themeToggle?.addEventListener("click", () => {
  document.body.classList.toggle("light-theme");
  const isLight = document.body.classList.contains("light-theme");
  themeToggle.textContent = isLight ? "☀️ Light" : "🌙 Dark";
});

loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  message.textContent = "Signing in...";

  try {
    const response = await fetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (response.redirected) {
      throw new Error("The sign-in request was redirected. Open the site using its https:// address and try again.");
    }
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(result.message || `Login failed (status ${response.status})`);
    }

    // The sign-in token arrives as an httpOnly cookie; only profile details are kept here.
    localStorage.removeItem("token");
    localStorage.setItem("user", JSON.stringify(result.data.user));

    if (result.data.user.is_admin || result.data.user.role === "admin") {
      window.location.href = "/admin.html";
    } else if (result.data.user.role === "trainer") {
      window.location.href = "/trainer-dashboard.html";
    } else {
      window.location.href = "/client-dashboard.html";
    }
  } catch (error) {
    message.textContent = error.message;
  }
});

registerForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;
  const role = registerRole?.value || "client";
  const username = registerUsername?.value.trim();
  const trainer_code = registerTrainerCode?.value.trim();

  message.textContent = "Creating account...";

  try {
    const response = await fetch("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        role,
        username: role === "trainer" ? username : undefined,
        trainer_code: role === "client" ? trainer_code : undefined,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Registration failed");
    }

    localStorage.removeItem("token");
    localStorage.setItem("user", JSON.stringify(result.data.user));

    message.textContent = "Account created. Redirecting...";
    window.location.href =
      result.data.user.role === "client"
        ? "/client-dashboard.html"
        : "/trainer-dashboard.html";
  } catch (error) {
    message.textContent = error.message;
  }
});

/* ---------- Trainer code lookup ---------- */

// Shows who a code belongs to as the client types, so they know before
// creating the account that they're joining the right trainer.
let lookupTimer = null;
let lookupSeq = 0;

function setCodeResult(text, tone = "") {
  if (!trainerCodeResult) return;
  trainerCodeResult.textContent = text;
  trainerCodeResult.dataset.tone = tone;
}

async function lookupTrainerCode() {
  const code = (registerTrainerCode?.value || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 6) {
    setCodeResult("Ask your trainer for their 6-character code.");
    return;
  }
  const seq = ++lookupSeq;
  setCodeResult("Checking code…");
  try {
    const response = await fetch(`/auth/trainer-code/${encodeURIComponent(code)}`);
    const result = await response.json().catch(() => ({}));
    if (seq !== lookupSeq) return;
    if (response.ok) {
      const trainer = result.data.trainer;
      setCodeResult(`✓ You'll join ${trainer.name} (@${trainer.username})`, "ok");
    } else {
      setCodeResult(result.message || "No trainer found with that code", "error");
    }
  } catch {
    if (seq === lookupSeq) setCodeResult("Couldn't check the code right now. You can still continue.", "error");
  }
}

registerTrainerCode?.addEventListener("input", () => {
  clearTimeout(lookupTimer);
  lookupTimer = setTimeout(lookupTrainerCode, 300);
});

setMode("login");
updateRegisterFields();

// Invite links (/?code=ABC-123) open the client sign-up with the code filled in.
const invitedCode = new URLSearchParams(window.location.search).get("code");
if (invitedCode && registerTrainerCode) {
  setMode("register");
  if (registerRole) registerRole.value = "client";
  updateRegisterFields();
  registerTrainerCode.value = invitedCode;
  lookupTrainerCode();
  document.getElementById("login")?.scrollIntoView();
}
