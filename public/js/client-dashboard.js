const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user") || "{}");

const info = document.getElementById("client-info");
const summary = document.getElementById("client-summary");
const assignmentsContainer = document.getElementById("client-assignments");
const progressContainer = document.getElementById("client-progress");
const progressForm = document.getElementById("progress-form");

if (!token || !user.id || user.role !== "client") {
  window.location.href = "/";
}

function api(path, options = {}) {
  return fetch(`/client${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  }).then(async (response) => {
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.message || "Request failed");
    }
    return result;
  });
}

function renderSummary(data) {
  if (!summary) {
    return;
  }

  const assignments = data.assignments || [];
  const logs = data.logs || [];

  summary.innerHTML = [
    `<li>${assignments.length} assigned program(s)</li>`,
    `<li>${logs.length} progress entry/entries</li>`,
    `<li>${assignments.filter((item) => item.status === "completed").length} completed program(s)</li>`,
  ].join("");
}

function trainerLabel(assignment) {
  return assignment.trainer_username || assignment.trainer_name || "-";
}

function renderAssignments(assignments) {
  if (!assignmentsContainer) {
    return;
  }

  assignmentsContainer.innerHTML = assignments.length
    ? assignments
        .map(
          (assignment) => `
            <article class="mini-card">
              <div class="section-header">
                <strong>${assignment.program_title || "Workout program"}</strong>
                <span class="pill">${assignment.status || "assigned"}</span>
              </div>
              <p>${assignment.program_description || "No description provided."}</p>
              <p><strong>Trainer:</strong> ${trainerLabel(assignment)}</p>
              <p><strong>Due:</strong> ${assignment.due_date || "Not set"}</p>
              <p><strong>Notes:</strong> ${assignment.notes || "None"}</p>
              <div>
                <strong>Exercises</strong>
                <ul>
                  ${(assignment.exercises || [])
                    .map(
                      (exercise) => `<li>${exercise.order_index}. ${exercise.name} - ${exercise.sets} x ${exercise.reps}${exercise.rest_seconds ? `, rest ${exercise.rest_seconds}s` : ""}</li>`,
                    )
                    .join("") || "<li>No exercises added yet.</li>"}
                </ul>
              </div>
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No assigned programs yet.</p>';
}

function renderProgress(logs) {
  if (!progressContainer) {
    return;
  }

  progressContainer.innerHTML = logs.length
    ? logs
        .map(
          (log) => `
            <article class="mini-card">
              <div class="section-header">
                <strong>${log.log_date}</strong>
                <span class="pill">${log.weight_kg || "-"} kg</span>
              </div>
              <p><strong>Body fat:</strong> ${log.body_fat_pct || "-"}%</p>
              <p>${log.notes || "No notes"}</p>
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No progress entries yet.</p>';
}

async function loadDashboard() {
  const result = await api("/dashboard");
  const data = result.data || {};

  if (info) {
    info.textContent = `Signed in as ${user.username || user.name} (${user.email})`;
  }

  renderSummary(data);
  renderAssignments(data.assignments || []);
  renderProgress(data.logs || []);
}

progressForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const payload = Object.fromEntries(new FormData(form).entries());

  await api("/progress", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  form.reset();
  await loadDashboard();
});

document.getElementById("client-refresh-btn")?.addEventListener("click", () => {
  loadDashboard().catch((error) => {
    window.alert(error.message);
  });
});

loadDashboard().catch((error) => {
  window.alert(error.message);
});
