const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const message = document.getElementById("form-message");
const toggleButtons = document.querySelectorAll(".switch-btn");
const themeToggle = document.getElementById("theme-toggle");
const registerRole = document.getElementById("register-role");
const registerUsername = document.getElementById("register-username");
const registerTrainerUsername = document.getElementById("register-trainer-username");
const registerUsernameRow = document.querySelector('[data-register-field="username"]');
const registerTrainerUsernameRow = document.querySelector('[data-register-field="trainer_username"]');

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
  if (registerTrainerUsernameRow) {
    registerTrainerUsernameRow.classList.toggle("hidden", isTrainer);
  }

  if (registerUsername) {
    registerUsername.required = isTrainer;
  }
  if (registerTrainerUsername) {
    registerTrainerUsername.required = !isTrainer;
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

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Login failed");
    }

    localStorage.setItem("token", result.data.token);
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
  const trainer_username = registerTrainerUsername?.value.trim();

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
        username,
        trainer_username,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Registration failed");
    }

    localStorage.setItem("token", result.data.token);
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

setMode("login");
updateRegisterFields();
