const user = JSON.parse(localStorage.getItem("user") || "{}");

// Page guard for convenience only; the server checks the sign-in cookie on every request.
if (!user.id || user.role !== "trainer") {
  window.location.href = "/";
}

const $ = (id) => document.getElementById(id);

const state = {
  clients: [],
  programs: [],
  assignments: [],
  exercises: [],
  selectedProgramId: null,
  workouts: [],
  sharedPrograms: [],
  previewProgramId: null,
  previewWorkouts: [],
  sessions: [],
  clientFilter: "active",
  collapsedWorkouts: new Set(),
  feedbackAssignmentId: null,
};

function userLabel(item) {
  return item.username ? `${item.name} (@${item.username})` : item.name;
}

function formPayload(form) {
  return Object.fromEntries(new FormData(form).entries());
}

// Wraps a form submit handler with error reporting and a success message.
function onSubmit(form, handler, successMessage) {
  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button && (button.disabled = true);
    try {
      await handler(formPayload(form), form);
      if (successMessage) showToast(successMessage);
    } catch (error) {
      showToast(error.message, true);
    } finally {
      button && (button.disabled = false);
    }
  });
}

/* ---------- Tabs ---------- */

function showTab(name) {
  history.replaceState(null, "", `#${name}`);
  document.querySelectorAll(".tab-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === name);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.hidden = panel.dataset.panel !== name;
  });
  if (name === "activity") {
    loadActivity().catch((error) => showToast(error.message, true));
  }
  if (name === "progress") {
    loadClientProgress().catch((error) => showToast(error.message, true));
  }
}

document.querySelectorAll(".tab-btn").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

/* ---------- Clients and assignments ---------- */

function renderSummary() {
  const counts = {
    active: state.clients.filter((client) => {
      const assignments = clientAssignments(client.id);
      return assignments.length === 0 || assignments.some((item) => item.status !== "completed");
    }).length,
    completed: state.assignments.filter((item) => item.status === "completed").length,
    incomplete: state.assignments.filter((item) => item.status !== "completed").length,
    feedback: new Set(
      state.assignments.filter((item) => Number(item.unread_feedback_count) > 0).map((item) => item.client_id),
    ).size,
  };
  const metrics = [
    ["active", "Active clients", counts.active],
    ["completed", "Programs Completed", counts.completed],
    ["incomplete", "Programs Outstanding", counts.incomplete],
    ["feedback", "Unread feedback", counts.feedback],
  ];
  $("trainer-summary").innerHTML = metrics
    .map(
      ([filter, label, count]) => `
        <button type="button" class="metric-tab ${state.clientFilter === filter ? "active" : ""}" data-client-filter="${filter}" role="tab" aria-selected="${state.clientFilter === filter}">
          <span class="muted small">${label}</span>
          <strong>${count}</strong>
        </button>`,
    )
    .join("");
}

function clientAssignments(clientId) {
  return state.assignments.filter((assignment) => String(assignment.client_id) === String(clientId));
}

function clientRowData(client) {
  const assignments = clientAssignments(client.id);
  const sessions = state.sessions.filter((session) => String(session.client_id) === String(client.id));
  return {
    ...client,
    assignments,
    latestSession: sessions[0],
    upcoming: assignments.find((assignment) => assignment.status !== "completed"),
    hasUnreadFeedback: assignments.some((assignment) => Number(assignment.unread_feedback_count) > 0),
  };
}

function renderClients() {
  const rows = state.clients.map(clientRowData).filter((client) => {
    if (state.clientFilter === "active") return client.assignments.length === 0 || client.assignments.some((item) => item.status !== "completed");
    if (state.clientFilter === "completed") return client.assignments.some((item) => item.status === "completed");
    if (state.clientFilter === "incomplete") return client.assignments.some((item) => item.status !== "completed");
    return client.hasUnreadFeedback;
  });
  $("trainer-clients").innerHTML = rows.length
    ? `<table class="data-table client-table">
        <thead><tr><th>Name</th><th>Email</th><th>Upcoming program</th><th>Last completed session</th><th>View</th></tr></thead>
        <tbody>${rows
        .map(
          (client) => `
            <tr>
              <td><div class="client-name">${escapeHtml(client.name)}</div><div class="muted small">@${escapeHtml(client.username || "client")}</div></td>
              <td>${escapeHtml(client.email)}</td>
              <td>${client.upcoming ? `<strong>${escapeHtml(client.upcoming.program_title || "Workout program")}</strong><div class="muted small">${escapeHtml((client.upcoming.status || "assigned").replace("_", " "))}</div>` : '<span class="muted">None scheduled</span>'}</td>
              <td>${client.latestSession ? formatDate(client.latestSession.session_date) : '<span class="muted">Not completed</span>'}</td>
              <td><button type="button" class="btn-secondary" data-view-progress="${client.id}" aria-label="View progress for ${escapeHtml(client.name)}">View</button></td>
            </tr>
          `,
        )
        .join("")}</tbody></table>`
    : `<p class="muted">${state.clients.length ? "No clients match this view." : "No clients yet. Create a login to add your first client."}</p>`;

  const options = state.clients
    .map((client) => `<option value="${client.id}">${escapeHtml(userLabel(client))}</option>`)
    .join("");
  const activitySelect = $("activity-client-select");
  const current = activitySelect.value;
  activitySelect.innerHTML = `<option value="">All clients</option>${options}`;
  activitySelect.value = current;

  const progressSelect = $("progress-client-select");
  const progressClient = progressSelect.value;
  progressSelect.innerHTML = `<option value="">Choose a client</option>${options}`;
  progressSelect.value = state.clients.some((client) => String(client.id) === progressClient) ? progressClient : "";

  const programFilter = $("program-client-filter");
  const selectedFilter = programFilter.value;
  programFilter.innerHTML = `<option value="">All clients</option>${options}`;
  programFilter.value = state.clients.some((client) => String(client.id) === selectedFilter)
    ? selectedFilter
    : "";
}

$("trainer-summary").addEventListener("click", (event) => {
  const filter = event.target.closest("[data-client-filter]")?.dataset.clientFilter;
  if (!filter) return;
  state.clientFilter = filter;
  renderSummary();
  renderClients();
});

function renderAssignments() {
  $("trainer-assignments").innerHTML = state.assignments.length
    ? state.assignments
        .map(
          (assignment) => `
            <article class="mini-card">
              <div class="section-header">
                <strong>${escapeHtml(assignment.client_name || assignment.client_username)}</strong>
                <span class="pill">${escapeHtml((assignment.status || "assigned").replace("_", " "))}</span>
              </div>
              <p>${escapeHtml(assignment.program_title || "Workout program")}</p>
              <p class="muted small">Due: ${escapeHtml(formatDate(assignment.due_date))}${assignment.notes ? ` · ${escapeHtml(assignment.notes)}` : ""}</p>
              <button type="button" class="btn-secondary feedback-open-btn" data-feedback-assignment="${assignment.id}">
                Feedback${assignment.unread_feedback_count ? ` <span class="feedback-badge">${assignment.unread_feedback_count}</span>` : ""}
              </button>
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No assignments yet.</p>';
}

function renderProgramSelects() {
  if (!state.programs.some((program) => program.id === state.selectedProgramId)) {
    state.selectedProgramId = state.programs[0]?.id ?? null;
  }
  renderMyPrograms();
}

function isCopy(program) {
  return Boolean(program.copied_from_trainer_id) && program.copied_from_trainer_id !== user.id;
}

function programBadge(program) {
  if (isCopy(program)) {
    return `<span class="tag">Copy · ${escapeHtml(program.copied_from_trainer_name || "another trainer")}</span>`;
  }
  return program.is_shared
    ? '<span class="tag tag-custom">Shared</span>'
    : '<span class="tag">Private</span>';
}

function renderMyPrograms() {
  const clientId = $("program-client-filter").value;
  const visiblePrograms = clientId
    ? state.programs.filter((program) =>
        state.assignments.some(
          (assignment) =>
            String(assignment.client_id) === clientId &&
            Number(assignment.workout_program_id) === Number(program.id),
        ),
      )
    : state.programs;
  const cards = visiblePrograms
    .map(
      (program) => `
        <div class="program-card-wrap">
          <div class="program-card ${program.id === state.selectedProgramId ? "active" : ""}" data-select-program="${program.id}" role="button" tabindex="0">
            <div class="program-card-head">
              <strong>${escapeHtml(program.title)}</strong>
              ${programBadge(program)}
            </div>
            ${program.description ? `<span class="muted small clamp-2">${escapeHtml(program.description)}</span>` : ""}
            <span class="muted small">${program.workout_count} workout(s) · ${program.exercise_count} exercise(s) · ${program.assignment_count} client(s)</span>
            ${program.is_shared && program.copy_count ? `<span class="muted small">Copied by ${program.copy_count} trainer(s)</span>` : ""}
            <button
            type="button"
            class="program-delete-btn"
            data-delete-program="${program.id}"
            title="Delete ${escapeHtml(program.title)}"
            aria-label="Delete ${escapeHtml(program.title)}"
            >🗑</button>
          </div>
          <div class="header-actions">
            <button type="button" class="btn-secondary" data-rename-program="${program.id}">Rename</button>
            <button type="button" class="btn-secondary" data-duplicate-program="${program.id}">Duplicate</button>
            <button type="button" class="btn-secondary" data-show-assign-dialog="${program.id}">Assign</button>
          </div>
        </div>`
    )
    .join("");

  $("my-programs").innerHTML = `${cards || `<p class="muted">${clientId ? "No programs are assigned to this client." : "No programs yet."}</p>`}
    ${
      `<button type="button" class="program-card program-card-new" data-new-program>
          <strong>+ New program</strong>
          <span class="muted small">${clientId ? "Create and assign to this client" : "Start from scratch"}</span>
        </button>`
    }`;
}

$("program-client-filter").addEventListener("change", async (event) => {
  const clientId = event.target.value;
  const visiblePrograms = clientId
    ? state.programs.filter((program) =>
        state.assignments.some(
          (assignment) =>
            String(assignment.client_id) === clientId &&
            Number(assignment.workout_program_id) === Number(program.id),
        ),
      )
    : state.programs;
  if (!visiblePrograms.some((program) => program.id === state.selectedProgramId)) {
    state.selectedProgramId = visiblePrograms[0]?.id ?? null;
  }
  renderMyPrograms();
  await loadProgram();
});

const trainerFeedbackDialog = document.createElement("dialog");
trainerFeedbackDialog.className = "feedback-dialog";
trainerFeedbackDialog.innerHTML = `
  <form method="dialog" id="trainer-feedback-form">
    <div class="dialog-head">
      <div><h2>Feedback</h2><p id="trainer-feedback-title" class="muted small"></p></div>
      <button type="button" class="dialog-close" data-close-feedback aria-label="Close">×</button>
    </div>
    <div id="trainer-feedback-messages" class="feedback-messages"></div>
    <textarea id="trainer-feedback-input" maxlength="2000" rows="3" placeholder="Write a reply..." required></textarea>
    <div class="dialog-actions"><button type="button" class="btn-link" data-close-feedback>Cancel</button><button type="submit" class="btn-secondary">Send</button></div>
  </form>`;
document.body.appendChild(trainerFeedbackDialog);

async function openTrainerFeedback(assignmentId) {
  state.feedbackAssignmentId = Number(assignmentId);
  const assignment = state.assignments.find((item) => Number(item.id) === Number(assignmentId));
  $("trainer-feedback-title").textContent = `${assignment?.client_name || "Client"} · ${assignment?.program_title || "Program"}`;
  $("trainer-feedback-messages").innerHTML = '<p class="muted">Loading feedback…</p>';
  trainerFeedbackDialog.showModal();
  try {
    const { data } = await apiRequest(`/trainer/assignments/${assignmentId}/feedback`);
    $("trainer-feedback-messages").innerHTML = data.feedback.length
      ? data.feedback.map(renderFeedbackMessage).join("")
      : '<p class="muted">No feedback yet.</p>';
    $("trainer-feedback-messages").scrollTop = $("trainer-feedback-messages").scrollHeight;
  } catch (error) {
    $("trainer-feedback-messages").innerHTML = `<p class="toast-error">${escapeHtml(error.message)}</p>`;
  }
}

function renderFeedbackMessage(item) {
  return `<article class="feedback-message ${item.author_role === "trainer" ? "feedback-outgoing" : "feedback-incoming"}">
    <div>${escapeHtml(item.message)}</div><small>${escapeHtml(item.author_name || item.author_username || "User")} · ${escapeHtml(formatDate(item.created_at))}</small>
  </article>`;
}

$("trainer-assignments").addEventListener("click", (event) => {
  const id = event.target.closest("[data-feedback-assignment]")?.dataset.feedbackAssignment;
  if (id) openTrainerFeedback(id);
});
trainerFeedbackDialog.addEventListener("click", (event) => {
  if (event.target.matches("[data-close-feedback]")) trainerFeedbackDialog.close();
});
trainerFeedbackDialog.querySelector("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = $("trainer-feedback-input");
  const message = input.value.trim();
  if (!message) return;
  try {
    await apiRequest(`/trainer/assignments/${state.feedbackAssignmentId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ message }),
    });
    input.value = "";
    await openTrainerFeedback(state.feedbackAssignmentId);
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  }
});

$("my-programs").addEventListener("click", (event) => {
  const deleteId = event.target.closest("[data-delete-program]")?.dataset.deleteProgram;
  if (deleteId) {
    deleteProgram(Number(deleteId));
    return;
  }
  const assignId = event.target.closest("[data-show-assign-dialog]")?.dataset.showAssignDialog;
  if (assignId) {
    openAssignProgramDialog(Number(assignId));
    return;
  }
  const renameId = event.target.closest("[data-rename-program]")?.dataset.renameProgram;
  if (renameId) {
    renameProgram(Number(renameId));
    return;
  }
  const duplicateId = event.target.closest("[data-duplicate-program]")?.dataset.duplicateProgram;
  if (duplicateId) {
    duplicateOwnedProgram(Number(duplicateId), $("program-client-filter").value || null);
    return;
  }
  const card = event.target.closest("[data-select-program], [data-new-program]");
  if (!card) return;
  if (card.dataset.newProgram !== undefined) {
    createProgramFromDashboard();
    return;
  }
  state.selectedProgramId = Number(card.dataset.selectProgram);
  renderMyPrograms();
  loadProgram()
    .then(() => $("builder-card").scrollIntoView({ behavior: "smooth", block: "start" }))
    .catch((error) => showToast(error.message, true));
});

$("my-programs").addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const card = event.target.closest("[data-select-program]");
  if (!card || event.target.closest("[data-delete-program]")) return;
  event.preventDefault();
  card.click();
});

async function deleteProgram(programId) {
  const program = state.programs.find((item) => item.id === programId);
  if (!program) return;
  if (!window.confirm(`Delete "${program.title}"? Its workouts, exercises, and client assignments will also be removed.`)) {
    return;
  }

  try {
    await apiRequest(`/workouts/programs/${programId}`, { method: "DELETE" });
    if (state.selectedProgramId === programId) {
      state.selectedProgramId = null;
      state.workouts = [];
    }
    await loadDashboard();
    showToast("Program deleted");
  } catch (error) {
    showToast(error.message, true);
  }
}

const assignProgramDialog = $("assign-program-dialog");
const assignProgramDialogForm = $("assign-program-dialog-form");
let assignDialogProgramId = null;

function openAssignProgramDialog(programId) {
  const program = state.programs.find((item) => item.id === programId);
  if (!program) return;
  assignDialogProgramId = programId;
  $("assign-program-dialog-title").textContent = program.title;
  $("assign-program-dialog-client").innerHTML = state.clients.length
    ? state.clients
        .map((client) => `<option value="${client.id}">${escapeHtml(userLabel(client))}</option>`)
        .join("")
    : '<option value="">No clients available</option>';
  assignProgramDialog.showModal();
  $("assign-program-dialog-client").focus();
}

function closeAssignProgramDialog() {
  assignDialogProgramId = null;
  assignProgramDialog.close();
}

document.querySelectorAll("[data-close-assign-dialog]").forEach((button) => {
  button.addEventListener("click", closeAssignProgramDialog);
});

assignProgramDialog.addEventListener("click", (event) => {
  if (event.target === assignProgramDialog) closeAssignProgramDialog();
});

assignProgramDialogForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!assignDialogProgramId) return;
  const programId = assignDialogProgramId;
  const clientId = $("assign-program-dialog-client").value;
  if (!clientId) {
    showToast("Choose a client first", true);
    return;
  }
  try {
    const result = await apiRequest(`/workouts/programs/${programId}/assign`, {
      method: "POST",
      body: JSON.stringify({
        client_id: clientId,
        notes: "Pushed from the trainer program dashboard.",
      }),
    });
    showToast(result.message || "Program pushed to client");
    closeAssignProgramDialog();
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  }
});

async function renameProgram(programId) {
  const program = state.programs.find((item) => item.id === programId);
  if (!program) return;
  const title = window.prompt("Program name", program.title);
  if (title === null || !title.trim() || title.trim() === program.title) return;

  try {
    await apiRequest(`/workouts/programs/${programId}`, {
      method: "PUT",
      body: JSON.stringify({ title: title.trim() }),
    });
    program.title = title.trim();
    renderProgramSelects();
    renderBuilder();
    showToast("Program renamed");
  } catch (error) {
    showToast(error.message, true);
  }
}

async function duplicateOwnedProgram(programId, clientId = null) {
  const source = state.programs.find((program) => program.id === programId);
  if (!source) return;
  const sourceAssignment = clientId
    ? state.assignments.find(
        (assignment) =>
          Number(assignment.workout_program_id) === programId &&
          Number(assignment.client_id) === Number(clientId),
      )
    : null;
  const title = window.prompt("Name for the duplicated program", `Duplicate of ${source.title}`);
  if (!title) return;
  try {
    const { data } = await apiRequest(`/workouts/programs/${programId}/duplicate`, {
      method: "POST",
      body: JSON.stringify({ title }),
    });
    if (sourceAssignment) {
      await apiRequest(`/workouts/programs/${data.program.id}/assign`, {
        method: "POST",
        body: JSON.stringify({
          client_id: Number(clientId),
          due_date: sourceAssignment.due_date || null,
          notes: sourceAssignment.notes || null,
        }),
      });
    }
    state.selectedProgramId = data.program.id;
    await loadDashboard();
    showToast(
      sourceAssignment
        ? "Program duplicated and reassigned to the filtered client"
        : "Program duplicated and ready to edit",
    );
    $("builder-card").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showToast(error.message, true);
  }

}

async function loadDashboard() {
  const [{ data = {} }, sessionsResult] = await Promise.all([
    apiRequest("/trainer/dashboard"),
    apiRequest("/trainer/sessions"),
  ]);
  state.clients = data.clients || [];
  state.programs = data.programs || [];
  state.assignments = data.assignments || [];
  state.sessions = sessionsResult.data?.sessions || [];
  if (data.trainer?.weight_unit && data.trainer.weight_unit !== getWeightUnit()) {
    setStoredWeightUnit(data.trainer.weight_unit);
    renderUnitToggle();
    renderUnitLabels();
  }

  renderTrainerCode(data.trainer?.trainer_code);
  $("trainer-info").textContent = `Signed in as ${user.name || user.username} (${user.email})`;
  renderSummary();
  renderClients();
  renderAssignments();
  renderProgramSelects();
  await loadProgram();
}

$("trainer-clients").addEventListener("click", (event) => {
  const id = event.target.closest("[data-view-progress]")?.dataset.viewProgress;
  if (id) {
    $("progress-client-select").value = id;
    showTab("progress");
  }
});

/* ---------- Client progress ---------- */

const clientProgressTracker = mountProgressTracker($("trainer-progress"), {
  readOnly: true,
  emptyText: "Choose a client to see their body stats and personal records.",
  emptyBodyText: "This client hasn't logged any body stats yet.",
  emptyPrText: "This client hasn't logged any weighted lifts yet.",
});

async function loadClientProgress() {
  const id = $("progress-client-select").value;
  if (!id) {
    clientProgressTracker.update(null);
    return;
  }
  const { data = {} } = await apiRequest(`/trainer/clients/${id}/progress`);
  // Ignore a response for a client the coach has since switched away from.
  if ($("progress-client-select").value !== id) return;
  clientProgressTracker.update({ logs: data.logs || [], lifts: data.lifts || [] });
}

$("progress-client-select").addEventListener("change", () => {
  loadClientProgress().catch((error) => showToast(error.message, true));
});

/* ---------- Client logins & trainer code ---------- */

function credentialsText(login) {
  return [
    `Your login for ${window.location.host}:`,
    `Website: ${window.location.origin}`,
    `Email: ${login.email}`,
    `Password: ${login.password}`,
    "Please change your password after you sign in.",
  ].join("\n");
}

async function copyText(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(message);
  } catch {
    window.prompt("Copy this:", text);
  }
}

// Same rules as the server: 12 readable characters in three groups.
function generatePassword() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const values = crypto.getRandomValues(new Uint32Array(12));
  const chars = [...values].map((value) => alphabet[value % alphabet.length]);
  return [0, 4, 8].map((start) => chars.slice(start, start + 4).join("")).join("-");
}

$("generate-password-btn").addEventListener("click", () => {
  $("create-client-form").password.value = generatePassword();
});

onSubmit(
  $("create-client-form"),
  async (payload, form) => {
    const { data } = await apiRequest("/trainer/clients", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    form.reset();

    // Shown once: the password isn't stored in readable form anywhere.
    const box = $("client-credentials");
    box.innerHTML = `
      <div class="section-header" style="margin-bottom: 6px">
        <strong>Login for ${escapeHtml(data.client.name)}</strong>
        <button type="button" class="btn-link" data-dismiss-credentials>Done</button>
      </div>
      <p class="muted small">Send these to your client now. The password won't be shown again.</p>
      <dl>
        <dt>Email</dt><dd>${escapeHtml(data.login.email)}</dd>
        <dt>Username</dt><dd>@${escapeHtml(data.client.username)}</dd>
        <dt>Password</dt><dd><code>${escapeHtml(data.login.password)}</code>${data.login.generated ? ' <span class="muted small">(generated)</span>' : ""}</dd>
      </dl>
      <button type="button" class="btn-secondary" data-copy-credentials>Copy login details</button>`;
    box.dataset.text = credentialsText(data.login);
    box.hidden = false;
    await loadDashboard();
  },
  "Client login created",
);

$("client-credentials").addEventListener("click", (event) => {
  const box = $("client-credentials");
  if (event.target.closest("[data-copy-credentials]")) {
    copyText(box.dataset.text, "Login details copied");
  } else if (event.target.closest("[data-dismiss-credentials]")) {
    box.hidden = true;
    box.innerHTML = "";
    delete box.dataset.text;
  }
});

let trainerCode = null;

function renderTrainerCode(code) {
  trainerCode = code;
  $("trainer-code").textContent = code || "–";
}

document.querySelector(".code-card").addEventListener("click", async (event) => {
  const action = event.target.closest("[data-code-action]")?.dataset.codeAction;
  if (!action || !trainerCode) return;

  if (action === "copy-code") {
    copyText(trainerCode, "Trainer code copied");
  } else if (action === "copy-link") {
    copyText(`${window.location.origin}/?code=${encodeURIComponent(trainerCode)}`, "Invite link copied");
  } else if (action === "regenerate") {
    if (!window.confirm("Create a new trainer code? Your current code and invite links will stop working. Existing clients stay linked to you.")) return;
    try {
      const result = await apiRequest("/trainer/code", { method: "POST" });
      renderTrainerCode(result.data.trainer_code);
      showToast(result.message);
    } catch (error) {
      showToast(error.message, true);
    }
  }
});

/* ---------- Program builder ---------- */

async function loadProgram() {
  if (!state.selectedProgramId) {
    state.workouts = [];
    renderBuilder();
    renderSharing();
    return;
  }
  const { data } = await apiRequest(`/workouts/programs/${state.selectedProgramId}`);
  state.workouts = data.workouts || [];
  renderBuilder();
  renderSharing();
}

function renderBuilder() {
  const container = $("program-builder");
  const program = state.programs.find((item) => item.id === state.selectedProgramId);
  $("builder-card").hidden = !program;
  $("builder-title").textContent = program ? program.title : "Program builder";
  $("rename-program-btn").hidden = !program;
  $("builder-sub").textContent = program
    ? `${state.workouts.length} workout(s) · assigned to ${program.assignment_count} client(s)`
    : "";

  if (!program) {
    container.innerHTML =
      '<div class="empty-state">Create your first program below, then add workouts and exercises to it.</div>';
  } else if (!state.workouts.length) {
    container.innerHTML = `
      <p class="muted">${escapeHtml(program.description || "")}</p>
      <div class="empty-state">
        <p>This program has no workouts yet.</p>
        <button type="button" class="btn-secondary" data-add-workout>+ Add first workout</button>
      </div>`;
  } else {
    container.innerHTML = `
      ${program.description ? `<p class="muted">${escapeHtml(program.description)}</p>` : ""}
      <div class="stack">
        ${state.workouts.map(renderWorkoutBlock).join("")}
      </div>`;
    container.insertAdjacentHTML(
      "beforeend",
      '<button type="button" class="btn-secondary add-workout-bottom" data-add-workout>+ Add another workout/day</button>',
    );
  }

}

$("rename-program-btn").addEventListener("click", () => {
  if (state.selectedProgramId) renameProgram(state.selectedProgramId);
});

function renderWorkoutBlock(workout) {
  const datalistId = `edit-exercise-suggestions-${workout.id}`;
  const rows = workout.exercises
    .map(
      (item) => `
        <tr data-item="${item.id}" draggable="true">
          <td>
            <span class="drag-handle" title="Drag to reorder" aria-label="Drag to reorder">⋮⋮</span>
            <button type="button" class="exercise-name-display" data-edit-exercise-name="${item.id}"
              aria-label="Edit ${escapeHtml(item.name)}">${escapeHtml(item.name)}</button>
            <input class="exercise-name-input" type="search" name="exercise_name"
              list="${datalistId}" value="${escapeHtml(item.name)}" maxlength="150"
              aria-label="Exercise name" hidden />
          </td>
          <td><input type="number" min="1" name="sets" value="${escapeHtml(item.sets)}" aria-label="Sets" /></td>
          <td><input name="reps" value="${escapeHtml(item.reps)}" aria-label="Reps" /></td>
          <td><input type="number" min="0" step="any" name="target_weight" value="${toDisplayWeight(item.target_weight_kg) ?? ""}" data-shown="${toDisplayWeight(item.target_weight_kg) ?? ""}" data-kg="${item.target_weight_kg ?? ""}" placeholder="–" aria-label="Weight in ${getWeightUnit()}" /></td>
          <td><input type="number" min="0" step="15" name="rest_seconds" value="${item.rest_seconds ?? ""}" placeholder="–" aria-label="Rest in seconds" /></td>
          <td><input name="notes" value="${escapeHtml(item.notes || "")}" placeholder="Notes" aria-label="Notes" /></td>
          <td style="white-space: nowrap">
            <button type="button" class="btn-link" data-save-item="${item.id}">Save</button>
            <button type="button" class="btn-link" data-remove-item="${item.id}" style="color:#fca5a5">Remove</button>
          </td>
        </tr>`,
    )
    .join("");

  const isCollapsed = state.collapsedWorkouts.has(workout.id);
  return `
    <article class="mini-card" data-workout="${workout.id}">
      <div class="section-header">
        <h3>${escapeHtml(workout.name)}</h3>
        <div class="header-actions">
          <button type="button" class="btn-secondary" data-toggle-workout="${workout.id}">${isCollapsed ? "Expand" : "Collapse"}</button>
          <button type="button" class="btn-secondary" data-rename-workout="${workout.id}">Rename</button>
          <button type="button" class="btn-danger" data-delete-workout="${workout.id}">Delete</button>
        </div>
      </div>
      ${isCollapsed
        ? ""
        : workout.exercises.length
          ? `<div class="table-wrap"><table class="data-table">
              <thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Weight (${getWeightUnit()})</th><th>Rest (s)</th><th>Notes</th><th></th></tr></thead>
              <tbody>${rows}</tbody>
            </table></div>`
          : '<p class="muted">No exercises yet. Add the first exercise below.</p>'}
      ${isCollapsed ? "" : `${renderInlineExerciseForm(workout)}
        <datalist id="${datalistId}">${state.exercises.map((exercise) =>
          `<option value="${escapeHtml(exercise.name)}"></option>`).join("")}</datalist>`}
    </article>`;
}

function renderInlineExerciseForm(workout) {
  const datalistId = `exercise-suggestions-${workout.id}`;
  const options = state.exercises
    .map(
      (exercise) =>
        `<option value="${escapeHtml(exercise.name)}">${escapeHtml(
          [exercise.category, exercise.equipment].filter(Boolean).join(" · "),
        )}</option>`,
    )
    .join("");
  return `
    <form class="inline-exercise-form" data-add-exercise-workout="${workout.id}">
      <strong>Add exercise</strong>
      <div class="inline-exercise-fields">
        <input type="search" name="exercise_name" list="${datalistId}" maxlength="150"
          placeholder="Search or type an exercise" aria-label="Exercise" autocomplete="off" required />
        <datalist id="${datalistId}">${options}</datalist>
        <input type="number" name="sets" min="1" value="3" placeholder="Sets" aria-label="Sets" required />
        <input name="reps" value="10" placeholder="Reps" aria-label="Reps" required />
        <input type="number" name="target_weight" min="0" step="any" placeholder="${getWeightUnit()}" aria-label="Target weight in ${getWeightUnit()}" />
        <input type="number" name="rest_seconds" min="0" step="15" placeholder="Rest (s)" aria-label="Rest in seconds" />
        <input name="notes" placeholder="Notes (optional)" aria-label="Coaching notes" />
        <button type="submit" class="btn-secondary">Add exercise</button>
      </div>
    </form>`;
}

async function findOrCreateExercise(name) {
    const normalizedName = String(name || "").trim();
    if (!normalizedName) {
      throw new Error("Exercise name is required");
    }

    const existing = state.exercises.find(
      (exercise) => exercise.name.trim().toLowerCase() === normalizedName.toLowerCase(),
    );
    if (existing) return existing.id;

    const { data } = await apiRequest("/exercises", {
      method: "POST",
      body: JSON.stringify({
        name: normalizedName,
        category: "Custom",
        description: "",
        equipment: "",
        difficulty: "beginner",
      }),
    });
    const exercise = {
      ...data.exercise,
      is_custom: true,
    };
    state.exercises.push(exercise);
    return exercise.id;
}

$("program-builder").addEventListener("click", async (event) => {
  const target = event.target;
  const base = `/workouts/programs/${state.selectedProgramId}`;

  try {
    if (target.dataset.addWorkout !== undefined) {
      await addWorkout();
    } else if (target.dataset.toggleWorkout) {
      const workoutId = Number(target.dataset.toggleWorkout);
      if (state.collapsedWorkouts.has(workoutId)) {
        state.collapsedWorkouts.delete(workoutId);
      } else {
        state.collapsedWorkouts.add(workoutId);
      }
      renderBuilder();
    } else if (target.dataset.editExerciseName) {
      const row = target.closest("tr");
      const display = row.querySelector(".exercise-name-display");
      const input = row.querySelector(".exercise-name-input");
      display.hidden = true;
      input.hidden = false;
      input.focus();
      input.select();
    } else if (target.dataset.saveItem) {
      const row = target.closest("tr");
      const body = {};
      row.querySelectorAll("input").forEach((input) => {
        if (input.name === "target_weight") {
          body.target_weight_kg =
            input.value === input.dataset.shown ? input.dataset.kg : fromDisplayWeight(input.value);
        } else {
          body[input.name] = input.value;
        }
      });
      body.exercise_id = await findOrCreateExercise(body.exercise_name);
      delete body.exercise_name;
      await apiRequest(`${base}/exercises/${target.dataset.saveItem}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      showToast("Targets saved");
      await loadProgram();
    } else if (target.dataset.dragHandle) {
      return;
    } else if (target.dataset.removeItem) {
      await apiRequest(`${base}/exercises/${target.dataset.removeItem}`, { method: "DELETE" });
      showToast("Exercise removed");
      await loadProgram();
    } else if (target.dataset.renameWorkout) {
      const workout = state.workouts.find((item) => item.id === Number(target.dataset.renameWorkout));
      const name = window.prompt("Workout name", workout?.name || "");
      if (!name) return;
      await apiRequest(`${base}/workouts/${workout.id}`, {
        method: "PUT",
        body: JSON.stringify({ name }),
      });
      await loadProgram();
    } else if (target.dataset.deleteWorkout) {
      if (!window.confirm("Delete this workout and all of its exercises?")) return;
      await apiRequest(`${base}/workouts/${target.dataset.deleteWorkout}`, { method: "DELETE" });
      showToast("Workout deleted");
      await loadProgram();
    }
  } catch (error) {
    showToast(error.message, true);
  }
});

const builder = $("program-builder");
builder.addEventListener("dragstart", (event) => {
  const row = event.target.closest("tr[draggable]");
  if (!row) return;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", row.dataset.item);
  row.classList.add("is-dragging");
});
builder.addEventListener("dragend", (event) => {
  event.target.closest("tr[draggable]")?.classList.remove("is-dragging");
});
builder.addEventListener("dragover", (event) => {
  const row = event.target.closest("tr[draggable]");
  if (!row) return;
  event.preventDefault();
  const dragging = builder.querySelector("tr.is-dragging");
  if (!dragging || dragging === row) return;
  const rect = row.getBoundingClientRect();
  row.parentElement.insertBefore(dragging, event.clientY < rect.top + rect.height / 2 ? row : row.nextSibling);
});
builder.addEventListener("drop", async (event) => {
  const row = event.target.closest("tr[draggable]");
  if (!row) return;
  event.preventDefault();
  const table = row.closest("table");
  const workout = row.closest("[data-workout]");
  const itemIds = [...table.querySelectorAll("tbody tr[data-item]")].map((item) => Number(item.dataset.item));
  try {
    await apiRequest(`/workouts/programs/${state.selectedProgramId}/workouts/${workout.dataset.workout}/exercises/reorder`, {
      method: "POST",
      body: JSON.stringify({ item_ids: itemIds }),
    });
    showToast("Exercise order updated");
    await loadProgram();
  } catch (error) {
    showToast(error.message, true);
    await loadProgram();
  }
});

async function addWorkout() {
  if (!state.selectedProgramId) return;
  const nextDay = state.workouts.length + 1;
  const name = window.prompt("Workout name", `Day ${nextDay}`);
  if (!name || !name.trim()) return;
  await apiRequest(`/workouts/programs/${state.selectedProgramId}/workouts`, {
    method: "POST",
    body: JSON.stringify({ name: name.trim() }),
  });
  await loadProgram();
  showToast("Workout added");
}

async function createProgramFromDashboard(clientId = $("program-client-filter").value || null) {
  const title = window.prompt("Program name");
  if (!title || !title.trim()) return;

  try {
    const { data } = await apiRequest("/workouts/programs", {
      method: "POST",
      body: JSON.stringify({ title: title.trim(), description: "" }),
    });
    state.selectedProgramId = data.program.id;
    await apiRequest(`/workouts/programs/${data.program.id}/workouts`, {
      method: "POST",
      body: JSON.stringify({ name: "Day 1" }),
    });
    if (clientId) {
      await apiRequest(`/workouts/programs/${data.program.id}/assign`, {
        method: "POST",
        body: JSON.stringify({ client_id: Number(clientId) }),
      });
    }
    await loadDashboard();
    showToast(clientId ? "Program created and assigned to the client" : "Program created with Day 1");
  } catch (error) {
    showToast(error.message, true);
  }
}

document.querySelector("#program-builder").addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-add-exercise-workout]");
  if (!form) return;
  event.preventDefault();
  const payload = formPayload(form);
  try {
    const { exercise_name, target_weight, ...rest } = payload;
    const exerciseId = await findOrCreateExercise(exercise_name);
    await apiRequest(`/workouts/programs/${state.selectedProgramId}/exercises`, {
      method: "POST",
      body: JSON.stringify({
        ...rest,
        exercise_id: exerciseId,
        workout_id: form.dataset.addExerciseWorkout,
        target_weight_kg: fromDisplayWeight(target_weight),
      }),
    });
    await loadProgram();
    showToast("Exercise added");
  } catch (error) {
    showToast(error.message, true);
  }
});

/* ---------- Sharing ---------- */

function renderSharing() {
  const program = state.programs.find((item) => item.id === state.selectedProgramId);
  const toggle = $("share-toggle");
  $("share-switch").hidden = !program;
  if (!program) {
    $("share-note").textContent = "";
    return;
  }

  const copy = isCopy(program);
  toggle.checked = Boolean(program.is_shared);
  toggle.disabled = copy;
  $("share-switch").classList.toggle("disabled", copy);
  $("share-note").textContent = copy
    ? `This is your copy of ${program.copied_from_trainer_name || "another trainer"}'s program, so it can't be shared. Only the original creator can share their work.`
    : program.is_shared
      ? "Shared — every trainer can see this program in their shared library and copy it. Your original stays yours."
      : "Private — only you can see this program.";
}

$("share-toggle").addEventListener("change", async (event) => {
  const program = state.programs.find((item) => item.id === state.selectedProgramId);
  if (!program) return;
  const isShared = event.target.checked;
  try {
    const result = await apiRequest(`/workouts/programs/${program.id}/sharing`, {
      method: "PUT",
      body: JSON.stringify({ is_shared: isShared }),
    });
    program.is_shared = isShared ? 1 : 0;
    renderSharing();
    renderMyPrograms();
    showToast(result.message);
  } catch (error) {
    event.target.checked = !isShared;
    showToast(error.message, true);
  }
});

function renderSharedPrograms() {
  const term = $("shared-search").value.trim().toLowerCase();
  const matches = state.sharedPrograms.filter(
    (program) =>
      !term ||
      `${program.title} ${program.description} ${program.owner_name} ${program.owner_username}`
        .toLowerCase()
        .includes(term),
  );

  $("shared-programs").innerHTML = matches.length
    ? matches
        .map(
          (program) => `
            <article class="program-card ${program.id === state.previewProgramId ? "active" : ""}">
              <div class="program-card-head">
                <strong>${escapeHtml(program.title)}</strong>
                ${program.copied_program_id ? '<span class="tag tag-custom">In your programs</span>' : ""}
              </div>
              <span class="muted small">by ${escapeHtml(program.owner_name)} (@${escapeHtml(program.owner_username)})</span>
              ${program.description ? `<span class="muted small clamp-2">${escapeHtml(program.description)}</span>` : ""}
              <span class="muted small">${program.workout_count} workout(s) · ${program.exercise_count} exercise(s)${program.copy_count ? ` · copied ${program.copy_count}×` : ""}</span>
              <div class="header-actions" style="margin-top: 6px">
                <button type="button" class="btn-secondary" data-preview-shared="${program.id}">${program.id === state.previewProgramId ? "Hide" : "Preview"}</button>
                ${
                  program.copied_program_id
                    ? `<button type="button" class="btn-secondary" data-open-duplicate="${program.copied_program_id}">Open my duplicate</button>`
                    : `<button type="button" class="btn-secondary" data-duplicate-shared="${program.id}">Duplicate to my programs</button>`
                }
              </div>
            </article>`,
        )
        .join("")
    : `<p class="muted">${state.sharedPrograms.length ? "No shared programs match your search." : "No other trainer has shared a program yet."}</p>`;

  const previewed = state.sharedPrograms.find((program) => program.id === state.previewProgramId);
  $("shared-preview").innerHTML = previewed
    ? `
      <div class="mini-card" style="margin-top: 16px">
        <div class="section-header">
          <h3>${escapeHtml(previewed.title)} <span class="muted small">by ${escapeHtml(previewed.owner_name)}</span></h3>
        </div>
        ${
          state.previewWorkouts.length
            ? `<div class="grid-2">${state.previewWorkouts
                .map(
                  (workout) => `
                    <div>
                      <strong>${escapeHtml(workout.name)}</strong>
                      <ul class="muted small" style="margin: 8px 0 0; padding-left: 18px">
                        ${workout.exercises.map((item) => `<li>${escapeHtml(item.name)} — ${escapeHtml(targetLabel(item))}</li>`).join("") || "<li>No exercises</li>"}
                      </ul>
                    </div>`,
                )
                .join("")}</div>`
            : '<p class="muted small">This program has no workouts yet.</p>'
        }
      </div>`
    : "";
}

async function loadSharedPrograms() {
  const { data } = await apiRequest("/workouts/shared-programs");
  state.sharedPrograms = data.programs || [];
  if (!state.sharedPrograms.some((program) => program.id === state.previewProgramId)) {
    state.previewProgramId = null;
  }
  renderSharedPrograms();
}

$("shared-search").addEventListener("input", renderSharedPrograms);

$("shared-programs").addEventListener("click", async (event) => {
  const previewId = Number(event.target.dataset.previewShared);
  const duplicateId = Number(event.target.dataset.duplicateShared);
  const openId = Number(event.target.dataset.openDuplicate);
  try {
    if (previewId) {
      if (state.previewProgramId === previewId) {
        state.previewProgramId = null;
      } else {
        const { data } = await apiRequest(`/workouts/shared-programs/${previewId}`);
        state.previewProgramId = previewId;
        state.previewWorkouts = data.workouts || [];
      }
      renderSharedPrograms();
    } else if (duplicateId) {
      const { data } = await apiRequest(`/workouts/shared-programs/${duplicateId}/duplicate`, { method: "POST" });
      state.selectedProgramId = data.program.id;
      await Promise.all([loadDashboard(), loadSharedPrograms()]);
      showToast("Duplicated — it's now in your programs and ready to edit");
      $("builder-card").scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (openId) {
      state.selectedProgramId = openId;
      renderMyPrograms();
      await loadProgram();
      $("builder-card").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  } catch (error) {
    showToast(error.message, true);
  }
});

/* ---------- Weight unit ---------- */

function renderUnitLabels() {
  document.querySelectorAll("[data-unit-label]").forEach((el) => {
    el.textContent = getWeightUnit();
  });
}

const renderUnitToggle = mountUnitToggle($("unit-toggle"), () => {
  renderUnitLabels();
  renderBuilder();
  renderSharedPrograms();
  renderActivity();
  clientProgressTracker.render();
});
renderUnitLabels();

/* ---------- Exercise library ---------- */

function exerciseMatches(exercise, term) {
  if (!term) return true;
  return [exercise.name, exercise.category, exercise.equipment]
    .join(" ")
    .toLowerCase()
    .includes(term);
}

function groupByCategory(exercises) {
  const groups = new Map();
  for (const exercise of exercises) {
    const key = exercise.category || "Other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(exercise);
  }
  return groups;
}

function renderExercisePicker() {
  if (!$("add-exercise-search") || !$("add-exercise-select")) return;
  const term = $("add-exercise-search").value.trim().toLowerCase();
  const matches = state.exercises.filter((exercise) => exerciseMatches(exercise, term));
  const groups = groupByCategory(matches);

  $("add-exercise-select").innerHTML = matches.length
    ? [...groups.entries()]
        .map(
          ([category, items]) => `
            <optgroup label="${escapeHtml(category)}">
              ${items
                .map(
                  (exercise) =>
                    `<option value="${exercise.id}">${escapeHtml(exercise.name)}${exercise.equipment ? ` (${escapeHtml(exercise.equipment)})` : ""}${exercise.is_custom ? " ★" : ""}</option>`,
                )
                .join("")}
            </optgroup>`,
        )
        .join("")
    : '<option value="">No matching exercises</option>';
}

function renderLibrary() {
  const term = $("library-search").value.trim().toLowerCase();
  const category = $("library-category").value;
  const matches = state.exercises.filter(
    (exercise) =>
      exerciseMatches(exercise, term) &&
      (!category || (exercise.category || "Other") === category),
  );

  $("library-count").textContent = `${matches.length} of ${state.exercises.length} exercises · ★ = created by you`;
  $("library-list").innerHTML = matches.length
    ? matches
        .map(
          (exercise) => `
            <article class="mini-card">
              <div class="section-header" style="margin-bottom: 4px">
                <strong>${escapeHtml(exercise.name)}${exercise.is_custom ? " ★" : ""}</strong>
                ${exercise.is_custom ? `<button type="button" class="btn-link" data-delete-exercise="${exercise.id}" style="color:#fca5a5">Delete</button>` : ""}
              </div>
              <p class="muted small">${escapeHtml(exercise.description || "No description.")}</p>
              <div class="tag-row">
                <span class="tag">${escapeHtml(exercise.category || "Other")}</span>
                ${exercise.equipment ? `<span class="tag">${escapeHtml(exercise.equipment)}</span>` : ""}
                <span class="tag">${escapeHtml(exercise.difficulty)}</span>
                <span class="tag ${exercise.is_custom ? "tag-custom" : ""}">${exercise.is_custom ? "Custom" : "Library"}</span>
              </div>
            </article>`,
        )
        .join("")
    : '<p class="muted">No exercises match your search.</p>';
}

function renderCategoryFilters() {
  const categories = [...new Set(state.exercises.map((exercise) => exercise.category || "Other"))].sort();
  const current = $("library-category").value;
  $("library-category").innerHTML =
    '<option value="">All categories</option>' +
    categories.map((category) => `<option>${escapeHtml(category)}</option>`).join("");
  $("library-category").value = categories.includes(current) ? current : "";
  $("category-options").innerHTML = categories
    .map((category) => `<option value="${escapeHtml(category)}"></option>`)
    .join("");
}

async function loadExercises() {
  const { data } = await apiRequest("/exercises");
  state.exercises = (data.exercises || []).map((exercise) => ({
    ...exercise,
    is_custom: Boolean(exercise.is_custom),
  }));
  renderCategoryFilters();
  renderLibrary();
  renderExercisePicker();
}

$("library-search").addEventListener("input", renderLibrary);
$("library-category").addEventListener("change", renderLibrary);

$("library-list").addEventListener("click", async (event) => {
  const id = event.target.dataset.deleteExercise;
  if (!id) return;
  if (!window.confirm("Delete this exercise? It will also be removed from any programs that use it.")) return;
  try {
    await apiRequest(`/exercises/${id}`, { method: "DELETE" });
    showToast("Exercise deleted");
    await Promise.all([loadExercises(), loadProgram()]);
  } catch (error) {
    showToast(error.message, true);
  }
});

onSubmit(
  $("create-exercise-form"),
  async (payload, form) => {
    await apiRequest("/exercises", { method: "POST", body: JSON.stringify(payload) });
    form.reset();
    await loadExercises();
  },
  "Exercise saved to your library",
);

/* ---------- Client activity ---------- */

async function loadActivity() {
  const clientId = $("activity-client-select").value;
  const query = clientId ? `?client_id=${encodeURIComponent(clientId)}` : "";
  const { data } = await apiRequest(`/trainer/sessions${query}`);
  state.sessions = data.sessions || [];
  renderActivity();
}

function renderActivity() {
  $("activity-list").innerHTML = renderSessionCards(state.sessions, { showClient: true });
}

$("activity-client-select").addEventListener("change", () => {
  loadActivity().catch((error) => showToast(error.message, true));
});

/* ---------- Startup ---------- */

$("refresh-trainer-btn").addEventListener("click", () => {
  loadDashboard().catch((error) => showToast(error.message, true));
});
$("sign-out-btn").addEventListener("click", signOut);

const initialTab = window.location.hash.slice(1);
if (document.querySelector(`[data-tab="${CSS.escape(initialTab)}"]`)) {
  showTab(initialTab);
}

Promise.all([loadDashboard(), loadExercises(), loadSharedPrograms()]).catch((error) => {
  showToast(error.message, true);
});
