// Helpers shared by the trainer and client dashboards.

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatKg(value) {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  return `${Number(value)} kg`;
}

/* ---------- Weight units ----------
   Weights are always stored in kg. Each user picks kg or lb for display and
   input; these helpers convert at the edges. */

const KG_PER_LB = 0.45359237;

function getWeightUnit() {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}").weight_unit === "lb" ? "lb" : "kg";
  } catch {
    return "kg";
  }
}

function setStoredWeightUnit(unit) {
  const stored = JSON.parse(localStorage.getItem("user") || "{}");
  stored.weight_unit = unit;
  localStorage.setItem("user", JSON.stringify(stored));
}

// kg (number or numeric string) -> number in the user's unit, 1 decimal.
function toDisplayWeight(kg) {
  if (kg === null || kg === undefined || kg === "") return null;
  const value = getWeightUnit() === "lb" ? Number(kg) / KG_PER_LB : Number(kg);
  return Math.round(value * 10) / 10;
}

// Value typed in the user's unit -> kg rounded to 2 decimals ("" stays "").
function fromDisplayWeight(value) {
  if (value === null || value === undefined || value === "") return "";
  const kg = getWeightUnit() === "lb" ? Number(value) * KG_PER_LB : Number(value);
  return Math.round(kg * 100) / 100;
}

function formatWeight(kg) {
  const value = toDisplayWeight(kg);
  return value === null ? "" : `${value} ${getWeightUnit()}`;
}

// Renders a kg | lb switch; saves the choice to the account, then calls onChange.
function mountUnitToggle(container, onChange) {
  const render = () => {
    const unit = getWeightUnit();
    container.innerHTML = `
      <div class="unit-toggle" role="group" aria-label="Weight unit">
        ${["kg", "lb"]
          .map(
            (option) =>
              `<button type="button" data-unit="${option}" aria-pressed="${option === unit}" class="${option === unit ? "active" : ""}">${option}</button>`,
          )
          .join("")}
      </div>`;
  };

  container.addEventListener("click", async (event) => {
    const unit = event.target.closest("[data-unit]")?.dataset.unit;
    if (!unit || unit === getWeightUnit()) return;
    const previous = getWeightUnit();
    setStoredWeightUnit(unit);
    render();
    onChange();
    try {
      await apiRequest("/auth/preferences", {
        method: "PUT",
        body: JSON.stringify({ weight_unit: unit }),
      });
    } catch (error) {
      setStoredWeightUnit(previous);
      render();
      onChange();
      showToast(error.message, true);
    }
  });

  render();
  return render;
}

function formatDate(value) {
  if (!value) {
    return "Not set";
  }
  return String(value).slice(0, 10);
}

function todayIso() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}

// Calls the API. The browser attaches the httpOnly sign-in cookie itself, so
// no token is handled here. Requests are always JSON, which the server
// requires for changes (its CSRF guard). Signs out on an expired session.
async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const result = await response.json().catch(() => ({}));

  if (response.status === 401) {
    signOut();
  }
  if (!response.ok) {
    throw new Error(result.message || "Request failed");
  }
  return result;
}

// Asks the server to clear the sign-in cookie, then leaves the page either way.
async function signOut() {
  try {
    await fetch("/auth/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    // Offline: the cookie still expires on its own.
  }
  localStorage.removeItem("token"); // left over from older versions
  localStorage.removeItem("user");
  window.location.href = "/";
}

function showToast(message, isError = false) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.toggle("toast-error", isError);
  toast.classList.add("visible");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("visible"), 3000);
}

function targetLabel(item) {
  const weight = formatWeight(item.target_weight_kg ?? item.target_weight);
  return `${item.sets ?? ""}${item.sets ? " × " : ""}${item.reps ?? item.target_reps ?? ""}${weight ? ` @ ${weight}` : ""}`;
}

// Renders logged sessions grouped by exercise, comparing each set to its target.
function renderSessionCards(sessions, { showClient = false, deletable = false } = {}) {
  if (!sessions.length) {
    return '<p class="muted">No workouts logged yet.</p>';
  }

  return sessions
    .map((session) => {
      // One row per exercise; sets (advanced mode) are matched to it, and an
      // exercise logged in simple mode shows as done with its note.
      const exercises = session.exercises?.length
        ? session.exercises
        : [...new Map((session.sets || []).map((set) => [`${set.program_exercise_id}-${set.exercise_name}`, set])).values()];

      const rows = exercises
        .map((exercise) => {
          const sets = (session.sets || []).filter(
            (set) =>
              set.program_exercise_id === exercise.program_exercise_id &&
              set.exercise_name === exercise.exercise_name,
          );
          const targetReps = exercise.target_reps || "-";
          const target = `${exercise.target_sets ? `${exercise.target_sets} × ` : ""}${escapeHtml(targetReps)}${/^\d+(-\d+)?$/.test(targetReps) && !exercise.target_sets ? " reps" : ""}${exercise.target_weight_kg ? ` @ ${escapeHtml(formatWeight(exercise.target_weight_kg))}` : ""}`;
          const chips = sets.length
            ? sets
                .map((set) => {
                  const hasTarget = set.target_weight_kg !== null && set.weight_kg !== null;
                  const diff = hasTarget ? Number(set.weight_kg) - Number(set.target_weight_kg) : 0;
                  const tone = diff > 0 ? "chip-up" : diff < 0 ? "chip-down" : "";
                  const label =
                    set.weight_kg === null
                      ? `${set.reps} ${set.reps === 1 ? "rep" : "reps"}`
                      : `${formatWeight(set.weight_kg)}${set.reps !== null ? ` × ${set.reps}` : ""}`;
                  return `<span class="set-chip ${tone}" title="Set ${set.set_number}">${escapeHtml(label)}</span>`;
                })
                .join("")
            : '<span class="set-chip chip-done">✓ Done</span>';
          const note = exercise.note
            ? `<div class="exercise-note">“${escapeHtml(exercise.note)}”</div>`
            : "";
          return `<tr><td>${escapeHtml(exercise.exercise_name)}${note}</td><td class="muted">${target}</td><td><div class="chip-row">${chips}</div></td></tr>`;
        })
        .join("");

      const who = showClient
        ? `<strong>${escapeHtml(session.client_name || session.client_username)}</strong> · `
        : "";

      return `
        <article class="mini-card session-card">
          <div class="section-header">
            <div>
              ${who}<strong>${escapeHtml(session.workout_name)}</strong>
              <div class="muted small">${escapeHtml(session.program_title)}${session.trainer_name ? ` · Trainer: ${escapeHtml(session.trainer_name)}` : ""}</div>
            </div>
            <div class="header-actions">
              <span class="pill">${escapeHtml(session.session_date)}</span>
              ${deletable ? `<button type="button" class="btn-link" data-delete-session="${session.id}" style="color:#fca5a5">Delete</button>` : ""}
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Exercise</th><th>Target</th><th>Completed</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
          ${session.notes ? `<p class="session-notes">“${escapeHtml(session.notes)}”</p>` : ""}
        </article>
      `;
    })
    .join("");
}
