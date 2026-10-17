const user = JSON.parse(localStorage.getItem("user") || "{}");

if (!localStorage.getItem("token") || !user.id || user.role !== "trainer") {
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
}

document.querySelectorAll(".tab-btn").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

/* ---------- Clients and assignments ---------- */

function renderSummary() {
  $("trainer-summary").innerHTML = [
    `<li>${state.clients.length} client(s)</li>`,
    `<li>${state.programs.length} program(s)</li>`,
    `<li>${state.assignments.length} assignment(s)</li>`,
  ].join("");
}

function renderClients() {
  $("trainer-clients").innerHTML = state.clients.length
    ? state.clients
        .map(
          (client) => `
            <article class="mini-card">
              <div class="section-header">
                <div>
                  <strong>${escapeHtml(userLabel(client))}</strong>
                  <div class="muted small">${escapeHtml(client.email)}</div>
                </div>
                <button type="button" class="btn-secondary" data-view-activity="${client.id}">View activity</button>
              </div>
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No clients yet. Clients can register with your username, or you can create one.</p>';

  const options = state.clients
    .map((client) => `<option value="${client.id}">${escapeHtml(userLabel(client))}</option>`)
    .join("");
  $("trainer-client-select").innerHTML =
    options || '<option value="">No clients available</option>';

  const activitySelect = $("activity-client-select");
  const current = activitySelect.value;
  activitySelect.innerHTML = `<option value="">All clients</option>${options}`;
  activitySelect.value = current;
}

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
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No assignments yet.</p>';
}

function renderProgramSelects() {
  const options = state.programs
    .map((program) => `<option value="${program.id}">${escapeHtml(program.title)}</option>`)
    .join("");
  $("trainer-program-select").innerHTML =
    options || '<option value="">Create a program first</option>';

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
  const cards = state.programs
    .map(
      (program) => `
        <button type="button" class="program-card ${program.id === state.selectedProgramId ? "active" : ""}" data-select-program="${program.id}">
          <div class="program-card-head">
            <strong>${escapeHtml(program.title)}</strong>
            ${programBadge(program)}
          </div>
          ${program.description ? `<span class="muted small clamp-2">${escapeHtml(program.description)}</span>` : ""}
          <span class="muted small">${program.workout_count} workout(s) · ${program.exercise_count} exercise(s) · ${program.assignment_count} client(s)</span>
          ${program.is_shared && program.copy_count ? `<span class="muted small">Copied by ${program.copy_count} trainer(s)</span>` : ""}
        </button>`,
    )
    .join("");

  $("my-programs").innerHTML = `${cards}
    <button type="button" class="program-card program-card-new" data-new-program>
      <strong>+ New program</strong>
      <span class="muted small">Start from scratch</span>
    </button>`;
}

$("my-programs").addEventListener("click", (event) => {
  const card = event.target.closest("[data-select-program], [data-new-program]");
  if (!card) return;
  if (card.dataset.newProgram !== undefined) {
    $("create-program-form").scrollIntoView({ behavior: "smooth", block: "center" });
    $("create-program-form").title.focus({ preventScroll: true });
    return;
  }
  state.selectedProgramId = Number(card.dataset.selectProgram);
  renderMyPrograms();
  loadProgram()
    .then(() => $("builder-card").scrollIntoView({ behavior: "smooth", block: "start" }))
    .catch((error) => showToast(error.message, true));
});

async function loadDashboard() {
  const { data = {} } = await apiRequest("/trainer/dashboard");
  state.clients = data.clients || [];
  state.programs = data.programs || [];
  state.assignments = data.assignments || [];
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
  const id = event.target.closest("[data-view-activity]")?.dataset.viewActivity;
  if (id) {
    $("activity-client-select").value = id;
    showTab("activity");
  }
});

onSubmit(
  $("assign-program-form"),
  async (payload, form) => {
    await apiRequest(`/workouts/programs/${payload.workout_program_id}/assign`, {
      method: "POST",
      body: JSON.stringify({
        client_id: payload.client_id,
        due_date: payload.due_date || null,
        notes: payload.notes || null,
      }),
    });
    form.reset();
    await loadDashboard();
  },
  "Program assigned",
);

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
  $("builder-title").textContent = program ? program.title : "Program builder";
  $("builder-sub").textContent = program
    ? `${state.workouts.length} workout(s) · assigned to ${program.assignment_count} client(s)`
    : "";

  if (!program) {
    container.innerHTML =
      '<div class="empty-state">Create your first program below, then add workouts and exercises to it.</div>';
  } else if (!state.workouts.length) {
    container.innerHTML = `
      <p class="muted">${escapeHtml(program.description || "")}</p>
      <div class="empty-state">This program has no workouts yet. Add one (e.g. “Day A – Lower body”) below.</div>`;
  } else {
    container.innerHTML = `
      ${program.description ? `<p class="muted">${escapeHtml(program.description)}</p>` : ""}
      <div class="stack">
        ${state.workouts.map(renderWorkoutBlock).join("")}
      </div>`;
  }

  $("add-exercise-workout").innerHTML = state.workouts.length
    ? state.workouts
        .map((workout) => `<option value="${workout.id}">${escapeHtml(workout.name)}</option>`)
        .join("")
    : '<option value="">Add a workout first</option>';
}

function renderWorkoutBlock(workout) {
  const rows = workout.exercises
    .map(
      (item) => `
        <tr data-item="${item.id}">
          <td>
            <strong>${escapeHtml(item.name)}</strong>
            <div class="muted small">${escapeHtml(item.category || "")}${item.equipment ? ` · ${escapeHtml(item.equipment)}` : ""}</div>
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

  return `
    <article class="mini-card" data-workout="${workout.id}">
      <div class="section-header">
        <h3>${escapeHtml(workout.name)}</h3>
        <div class="header-actions">
          <button type="button" class="btn-secondary" data-rename-workout="${workout.id}">Rename</button>
          <button type="button" class="btn-danger" data-delete-workout="${workout.id}">Delete</button>
        </div>
      </div>
      ${
        workout.exercises.length
          ? `<div class="table-wrap"><table class="data-table">
              <thead><tr><th>Exercise</th><th>Sets</th><th>Reps</th><th>Weight (${getWeightUnit()})</th><th>Rest (s)</th><th>Notes</th><th></th></tr></thead>
              <tbody>${rows}</tbody>
            </table></div>`
          : '<p class="muted">No exercises yet. Use “Add exercise to a workout” below.</p>'
      }
    </article>`;
}

$("program-builder").addEventListener("click", async (event) => {
  const target = event.target;
  const base = `/workouts/programs/${state.selectedProgramId}`;

  try {
    if (target.dataset.saveItem) {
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
      await apiRequest(`${base}/exercises/${target.dataset.saveItem}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });
      showToast("Targets saved");
      await loadProgram();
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

onSubmit(
  $("create-program-form"),
  async (payload, form) => {
    const { data } = await apiRequest("/workouts/programs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    form.reset();
    state.selectedProgramId = data.program.id;
    await loadDashboard();
  },
  "Program created",
);

onSubmit(
  $("add-workout-form"),
  async (payload, form) => {
    if (!state.selectedProgramId) throw new Error("Create a program first");
    await apiRequest(`/workouts/programs/${state.selectedProgramId}/workouts`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    form.reset();
    await loadProgram();
  },
  "Workout added",
);

onSubmit(
  $("add-exercise-form"),
  async (payload, form) => {
    if (!state.selectedProgramId) throw new Error("Create a program first");
    const { target_weight, ...rest } = payload;
    await apiRequest(`/workouts/programs/${state.selectedProgramId}/exercises`, {
      method: "POST",
      body: JSON.stringify({ ...rest, target_weight_kg: fromDisplayWeight(target_weight) }),
    });
    const workoutId = payload.workout_id;
    form.reset();
    $("add-exercise-workout").value = workoutId;
    renderExercisePicker();
    await loadProgram();
    $("add-exercise-workout").value = workoutId;
  },
  "Exercise added",
);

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
                    ? `<button type="button" class="btn-secondary" data-open-copy="${program.copied_program_id}">Open my copy</button>`
                    : `<button type="button" class="btn-secondary" data-copy-shared="${program.id}">Copy to my programs</button>`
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
  const copyId = Number(event.target.dataset.copyShared);
  const openId = Number(event.target.dataset.openCopy);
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
    } else if (copyId) {
      const { data } = await apiRequest(`/workouts/shared-programs/${copyId}/copy`, { method: "POST" });
      state.selectedProgramId = data.program.id;
      await Promise.all([loadDashboard(), loadSharedPrograms()]);
      showToast("Copied — it's now in your programs and ready to edit");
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

$("add-exercise-search").addEventListener("input", renderExercisePicker);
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
