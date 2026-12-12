const user = JSON.parse(localStorage.getItem("user") || "{}");

// Page guard for convenience only; the server checks the sign-in cookie on every request.
if (!user.id || !(user.is_admin || user.role === "admin")) {
  window.location.href = "/";
}

const $ = (id) => document.getElementById(id);

const state = {
  users: [],
  programs: [],
  assignments: [],
  exercises: [],
  days: 30,
  selectedUserId: null,
  selectedProgramId: null,
};

const ROLE_LABELS = { client: "Client", trainer: "Trainer", admin: "Admin" };
const STATUS_LABELS = {
  assigned: "Assigned",
  in_progress: "In progress",
  completed: "Completed",
  paused: "Paused",
};

const admin = (path, options) => apiRequest(`/admin${path}`, options);
const kg = (value) => `${compactNumber(Number(value) || 0)} kg`;
const isSelf = (id) => Number(id) === Number(user.id);
const trainers = () => state.users.filter((item) => item.role === "trainer");
const clients = () => state.users.filter((item) => item.role === "client");

function userName(item) {
  return item.username ? `${item.name} (@${item.username})` : item.name;
}

function table(headers, rows, emptyMessage) {
  if (!rows.length) {
    return `<p class="muted">${escapeHtml(emptyMessage)}</p>`;
  }
  const head = headers
    .map((header) => {
      const [text, cls] = Array.isArray(header) ? header : [header, ""];
      return `<th class="${cls}">${escapeHtml(text)}</th>`;
    })
    .join("");
  return `<table class="data-table"><thead><tr>${head}</tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

function statusText(isActive) {
  return isActive ? "Active" : '<span class="status-off">Deactivated</span>';
}

async function run(action, successMessage) {
  try {
    await action();
    if (successMessage) showToast(successMessage);
  } catch (error) {
    showToast(error.message, true);
  }
}

/* ---------- Tabs ---------- */

const tabLoaders = {
  overview: () => loadAnalytics(),
  users: () => loadUsers(),
  programs: () => loadPrograms(),
  exercises: () => loadExercises(),
  activity: () => loadActivity(),
};

function showTab(name) {
  history.replaceState(null, "", `#${name}`);
  document.querySelectorAll(".tab-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === name);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.hidden = panel.dataset.panel !== name;
  });
  run(tabLoaders[name]);
}

document.querySelectorAll(".tab-btn").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

/* ---------- Analytics ---------- */

function renderStatTiles(summary) {
  const tiles = [
    ["Workouts logged", summary.sessions, `${summary.sessions_all_time} all time`],
    ["Active clients", summary.active_clients, `of ${summary.clients} clients`],
    ["Sets logged", summary.sets, ""],
    ["Volume lifted", kg(summary.volume_kg), "weight × reps"],
    ["Trainers", summary.trainers, `${summary.programs} programs`],
    ["Deactivated accounts", summary.inactive, `${summary.clients + summary.trainers + summary.admins} accounts total`],
  ];
  $("stat-tiles").innerHTML = tiles
    .map(
      ([label, value, note]) => `
        <div class="stat-tile">
          <div class="stat-label">${escapeHtml(label)}</div>
          <div class="stat-value">${escapeHtml(value)}</div>
          ${note ? `<div class="stat-note">${escapeHtml(note)}</div>` : ""}
        </div>`,
    )
    .join("");

  renderPlatformSummary(summary);
}

function renderPlatformSummary(summary) {
  $("admin-summary").innerHTML = [
    `<li>${summary.clients} client(s) · ${summary.trainers} trainer(s) · ${summary.admins} admin(s)</li>`,
    `<li>${summary.programs} program(s) · ${summary.assignments} assignment(s)</li>`,
    `<li>${summary.sessions_all_time} workout(s) logged all time</li>`,
  ].join("");
}

async function loadAnalytics() {
  const { data } = await admin(`/analytics?days=${state.days}`);
  const periodText = $("period-select").selectedOptions[0].textContent;
  document.querySelectorAll(".period-label").forEach((el) => {
    el.textContent = periodText;
  });

  renderStatTiles(data.summary);

  const weekly = data.weekly.map((week) => ({
    label: shortDate(week.week_start),
    tooltipLabel: `Week of ${shortDate(week.week_start)}`,
    sessions: week.sessions,
    volume: week.volume_kg,
  }));
  renderBarChart(
    $("chart-weekly-sessions"),
    weekly.map((week) => ({ ...week, value: week.sessions })),
    { format: (value) => compactNumber(value), emptyMessage: "No workouts logged in the last 12 weeks" },
  );
  renderBarChart(
    $("chart-weekly-volume"),
    weekly.map((week) => ({ ...week, value: week.volume })),
    { format: (value) => compactNumber(value), emptyMessage: "No weighted sets logged in the last 12 weeks" },
  );
  $("table-weekly").innerHTML = table(
    ["Week of", ["Workouts", "num"], ["Volume (kg)", "num"]],
    data.weekly.map(
      (week) => `<tr><td>${escapeHtml(week.week_start)}</td><td class="num">${week.sessions}</td><td class="num">${Math.round(week.volume_kg).toLocaleString()}</td></tr>`,
    ),
    "No data",
  );

  renderHBarList(
    $("chart-top-workouts"),
    data.topWorkouts.map((item) => ({
      label: item.workout_name,
      sublabel: `${item.program_title} · ${item.clients} client(s)`,
      value: Number(item.sessions),
    })),
    { format: (value) => `${value}×`, emptyMessage: "No workouts logged in this period" },
  );

  $("table-top-exercises").innerHTML = table(
    ["Exercise", ["Sessions", "num"], ["Sets", "num"], ["Top weight", "num"], ["Avg weight", "num"], ["Volume", "num"]],
    data.topExercises.map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.exercise_name)}</td>
          <td class="num">${item.sessions}</td>
          <td class="num">${item.sets}</td>
          <td class="num">${item.max_weight_kg === null ? "–" : escapeHtml(formatKg(item.max_weight_kg))}</td>
          <td class="num">${item.avg_weight_kg === null ? "–" : escapeHtml(formatKg(item.avg_weight_kg))}</td>
          <td class="num">${Number(item.volume_kg) ? escapeHtml(kg(item.volume_kg)) : "–"}</td>
        </tr>`,
    ),
    "No exercises logged in this period.",
  );

  $("table-trainers").innerHTML = table(
    ["Trainer", ["Clients", "num"], ["Programs", "num"], ["Workouts logged", "num"], "Status"],
    data.trainers.map(
      (item) => `
        <tr>
          <td><button type="button" class="btn-link" data-action="view-user" data-id="${item.id}">${escapeHtml(userName(item))}</button></td>
          <td class="num">${item.clients}</td>
          <td class="num">${item.programs}</td>
          <td class="num">${item.sessions}</td>
          <td>${statusText(item.is_active)}</td>
        </tr>`,
    ),
    "No trainers yet.",
  );

  $("table-clients").innerHTML = table(
    ["Client", "Trainer", ["Workouts", "num"], "Last workout"],
    data.clients.map(
      (item) => `
        <tr>
          <td><button type="button" class="btn-link" data-action="view-user" data-id="${item.id}">${escapeHtml(userName(item))}</button></td>
          <td>${escapeHtml(item.trainer_name || "Unassigned")}</td>
          <td class="num">${item.sessions}</td>
          <td>${escapeHtml(item.last_session || "–")}</td>
        </tr>`,
    ),
    "No clients yet.",
  );

  const exerciseSelect = $("strength-exercise");
  const currentExercise = exerciseSelect.value;
  exerciseSelect.innerHTML = data.exerciseNames.length
    ? data.exerciseNames.map((name) => `<option>${escapeHtml(name)}</option>`).join("")
    : '<option value="">No weighted sets yet</option>';
  if (data.exerciseNames.includes(currentExercise)) exerciseSelect.value = currentExercise;

  const clientSelect = $("strength-client");
  if (!clientSelect.value && data.clients[0]?.sessions > 0) {
    clientSelect.value = String(data.clients[0].id);
  }
  await loadStrength();
}

async function loadStrength() {
  const exercise = $("strength-exercise").value;
  const clientId = $("strength-client").value;
  if (!exercise || !clientId) {
    renderLineChart($("chart-strength"), [], {
      emptyMessage: exercise ? "Choose a client to see their progress." : "Once clients log weighted sets, their progress shows here.",
    });
    $("table-strength").innerHTML = "";
    return;
  }

  const query = new URLSearchParams({ exercise });
  if (clientId) query.set("client_id", clientId);
  const { data } = await admin(`/analytics/strength?${query}`);

  renderLineChart(
    $("chart-strength"),
    data.points.map((point) => ({
      date: point.date,
      value: point.max_weight_kg,
      tooltipLabel: shortDate(point.date),
    })),
    { format: (value) => `${Number(value)} kg`, emptyMessage: "This client hasn't logged weight for this exercise yet." },
  );
  $("table-strength").innerHTML = table(
    ["Date", ["Heaviest set", "num"]],
    data.points.map(
      (point) => `<tr><td>${escapeHtml(point.date)}</td><td class="num">${escapeHtml(formatKg(point.max_weight_kg))}</td></tr>`,
    ),
    "No data",
  );
}

$("period-select").addEventListener("change", (event) => {
  state.days = Number(event.target.value);
  run(loadAnalytics);
});
$("strength-exercise").addEventListener("change", () => run(loadStrength));
$("strength-client").addEventListener("change", () => run(loadStrength));

/* ---------- Users ---------- */

function renderUserSelects() {
  const clientOptions = clients()
    .map((item) => `<option value="${item.id}">${escapeHtml(userName(item))}</option>`)
    .join("");
  const trainerOptions = trainers()
    .map((item) => `<option value="${item.id}">${escapeHtml(userName(item))}</option>`)
    .join("");

  const keep = (id, html) => {
    const select = $(id);
    const value = select.value;
    select.innerHTML = html;
    select.value = [...select.options].some((option) => option.value === value) ? value : "";
  };
  keep("strength-client", `<option value="">Choose a client</option>${clientOptions}`);
  keep("activity-client", `<option value="">All clients</option>${clientOptions}`);
  keep("activity-trainer", `<option value="">All trainers</option>${trainerOptions}`);
  keep("user-form-trainer", `<option value="">Unassigned</option>${trainerOptions}`);
}

function renderUsers() {
  const term = $("user-search").value.trim().toLowerCase();
  const role = $("user-role-filter").value;
  const rows = state.users
    .filter((item) => !role || item.role === role)
    .filter((item) => !term || `${item.name} ${item.username} ${item.email}`.toLowerCase().includes(term))
    .map((item) => {
      const relation =
        item.role === "client"
          ? escapeHtml(item.trainer_name || "Unassigned")
          : item.role === "trainer"
            ? `${item.client_count} client(s)`
            : "–";
      const activity =
        item.role === "client"
          ? `${item.session_count}${item.last_session ? ` <span class="muted small">· last ${escapeHtml(item.last_session)}</span>` : ""}`
          : "–";
      const self = isSelf(item.id);
      return `
        <tr class="${item.id === state.selectedUserId ? "selected" : ""}">
          <td>
            <strong>${escapeHtml(item.name)}</strong>${self ? ' <span class="muted small">(you)</span>' : ""}
            <div class="muted small">@${escapeHtml(item.username)} · ${escapeHtml(item.email)}</div>
          </td>
          <td><span class="role-pill">${ROLE_LABELS[item.role] || escapeHtml(item.role)}</span></td>
          <td>${relation}</td>
          <td>${activity}</td>
          <td>${statusText(item.is_active)}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn-link" data-action="view-user" data-id="${item.id}">View</button>
              <button type="button" class="btn-link" data-action="edit-user" data-id="${item.id}">Edit</button>
              <button type="button" class="btn-link" data-action="reset-password" data-id="${item.id}">Reset password</button>
              ${self ? "" : `<button type="button" class="btn-link" data-action="toggle-user" data-id="${item.id}">${item.is_active ? "Deactivate" : "Activate"}</button>`}
              ${self ? "" : `<button type="button" class="btn-link danger" data-action="delete-user" data-id="${item.id}">Delete</button>`}
            </div>
          </td>
        </tr>`;
    });

  $("users-table").innerHTML = table(
    ["User", "Role", "Trainer / clients", "Workouts logged", "Status", ""],
    rows,
    "No users match your filters.",
  );
}

async function loadUsers() {
  const { data } = await admin("/users");
  state.users = data.users || [];
  renderUserSelects();
  renderUsers();
}

$("user-search").addEventListener("input", renderUsers);
$("user-role-filter").addEventListener("change", renderUsers);

// User form (create and edit)
const userForm = $("user-form");
userForm.trainer_id.id = "user-form-trainer";

function syncUserFormFields() {
  const isEdit = Boolean(userForm.user_id.value);
  userForm.querySelector('[data-field="trainer"]').hidden = userForm.role.value !== "client";
  userForm.querySelector('[data-field="password"]').hidden = isEdit;
  userForm.password.required = !isEdit;
}

function openUserForm(existing = null) {
  userForm.reset();
  userForm.user_id.value = existing?.id || "";
  if (existing) {
    userForm.name.value = existing.name;
    userForm.username.value = existing.username || "";
    userForm.email.value = existing.email;
    userForm.role.value = existing.role;
    userForm.trainer_id.value = existing.trainer_id || "";
    userForm.is_active.value = existing.is_active ? "true" : "false";
  }
  // You can't demote or deactivate yourself.
  const self = existing && isSelf(existing.id);
  userForm.role.disabled = Boolean(self);
  userForm.is_active.disabled = Boolean(self);

  $("user-form-title").textContent = existing ? `Edit ${existing.name}` : "New user";
  $("user-form-card").hidden = false;
  syncUserFormFields();
  $("user-form-card").scrollIntoView({ behavior: "smooth", block: "start" });
  userForm.name.focus({ preventScroll: true });
}

userForm.role.addEventListener("change", syncUserFormFields);
$("new-user-btn").addEventListener("click", () => openUserForm());
$("cancel-user-form").addEventListener("click", () => {
  $("user-form-card").hidden = true;
});

userForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const id = userForm.user_id.value;
  const body = {
    name: userForm.name.value.trim(),
    username: userForm.username.value.trim(),
    email: userForm.email.value.trim(),
    role: userForm.role.value,
    trainer_id: userForm.role.value === "client" ? userForm.trainer_id.value || null : null,
    is_active: userForm.is_active.value === "true",
  };
  if (!id) body.password = userForm.password.value;

  run(async () => {
    await admin(id ? `/users/${id}` : "/users", {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(body),
    });
    $("user-form-card").hidden = true;
    await loadUsers();
    if (id && Number(id) === state.selectedUserId) await viewUser(Number(id));
  }, id ? "User updated" : "User created");
});

async function viewUser(id) {
  state.selectedUserId = id;
  renderUsers();

  const { data } = await admin(`/users/${id}`);
  const detail = data.user;
  const container = $("user-detail");

  const facts = [
    ["Username", `@${detail.username}`],
    ["Email", detail.email],
    ["Status", detail.is_active ? "Active" : "Deactivated"],
    ["Joined", formatDate(detail.created_at)],
  ];
  if (detail.role === "client") facts.push(["Trainer", data.trainer ? userName(data.trainer) : "Unassigned"]);
  if (detail.role === "trainer") facts.push(["Trainer code", detail.trainer_code || "–"], ["Clients", String(data.clients.length)], ["Programs", String(data.programs.length)]);

  let sections = "";
  if (detail.role === "client") {
    sections += `
      <h3>Assigned programs</h3>
      ${table(
        ["Program", "Trainer", "Status", "Due"],
        data.assignments.map(
          (item) => `<tr><td>${escapeHtml(item.program_title)}</td><td>${escapeHtml(item.trainer_name || "–")}</td><td>${escapeHtml(STATUS_LABELS[item.status] || item.status)}</td><td>${escapeHtml(formatDate(item.due_date))}</td></tr>`,
        ),
        "No programs assigned.",
      )}
      <h3>Body weight</h3>
      <div id="chart-body-weight" class="chart"></div>
      <h3>Recent workouts</h3>
      <div class="stack">${renderSessionCards(data.sessions)}</div>`;
  } else if (detail.role === "trainer") {
    sections += `
      <div class="grid-2">
        <div>
          <h3>Clients</h3>
          ${table(
            ["Client", "Email"],
            data.clients.map(
              (item) => `<tr><td><button type="button" class="btn-link" data-action="view-user" data-id="${item.id}">${escapeHtml(userName(item))}</button></td><td>${escapeHtml(item.email)}</td></tr>`,
            ),
            "No clients.",
          )}
        </div>
        <div>
          <h3>Programs</h3>
          ${table(
            ["Program", "Status"],
            data.programs.map(
              (item) => `<tr><td><button type="button" class="btn-link" data-action="view-program" data-id="${item.id}">${escapeHtml(item.title)}</button></td><td>${statusText(item.is_active)}</td></tr>`,
            ),
            "No programs.",
          )}
        </div>
      </div>
      <h3>Recent workouts by their clients</h3>
      <div class="stack">${renderSessionCards(data.sessions, { showClient: true })}</div>`;
  }

  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>${escapeHtml(detail.name)}</h2>
        <span class="role-pill">${ROLE_LABELS[detail.role] || escapeHtml(detail.role)}</span>
      </div>
      <div class="header-actions">
        <button type="button" class="btn-secondary" data-action="edit-user" data-id="${detail.id}">Edit</button>
        <button type="button" class="btn-secondary" data-action="reset-password" data-id="${detail.id}">Reset password</button>
        <button type="button" class="btn-secondary" data-action="close-user">Close</button>
      </div>
    </div>
    <div class="detail-grid">
      ${facts.map(([label, value]) => `<div><span>${escapeHtml(label)}</span>${escapeHtml(value)}</div>`).join("")}
    </div>
    ${sections}`;
  container.hidden = false;

  if (detail.role === "client") {
    const points = [...data.bodyLogs]
      .filter((log) => log.weight_kg !== null)
      .reverse()
      .map((log) => ({ date: formatDate(log.log_date), value: Number(log.weight_kg) }));
    renderLineChart($("chart-body-weight"), points, {
      format: (value) => `${Number(value)} kg`,
      height: 200,
      emptyMessage: "No body weight entries yet.",
    });
  }
  container.scrollIntoView({ behavior: "smooth", block: "start" });
}

function findUser(id) {
  return state.users.find((item) => item.id === Number(id));
}

async function resetPassword(id) {
  const target = findUser(id);
  const password = window.prompt(`New password for ${target?.name || "this user"} (at least 8 characters)`);
  if (password === null) return;
  if (password.length < 8) {
    showToast("Password must be at least 8 characters", true);
    return;
  }
  await run(
    () => admin(`/users/${id}/password`, { method: "PUT", body: JSON.stringify({ password }) }),
    "Password reset",
  );
}

async function toggleUser(id) {
  const target = findUser(id);
  if (!target) return;
  const activate = !target.is_active;
  if (!activate && !window.confirm(`Deactivate ${target.name}? They will be signed out and unable to log in.`)) return;
  await run(async () => {
    await admin(`/users/${id}`, { method: "PUT", body: JSON.stringify({ is_active: activate }) });
    await loadUsers();
  }, activate ? "Account activated" : "Account deactivated");
}

async function deleteUser(id) {
  const target = findUser(id);
  if (!target) return;
  const consequences = {
    client: "Their assignments, workout logs, and body progress will be permanently deleted.",
    trainer: "Their programs will be deleted, along with client assignments and workout logs for those programs. Clients must be reassigned first.",
    admin: "They will lose access to the admin panel.",
  };
  if (!window.confirm(`Delete ${target.name}?\n\n${consequences[target.role] || ""}`)) return;
  await run(async () => {
    await admin(`/users/${id}`, { method: "DELETE" });
    if (state.selectedUserId === Number(id)) {
      state.selectedUserId = null;
      $("user-detail").hidden = true;
    }
    await loadUsers();
  }, "User deleted");
}

/* ---------- Programs & assignments ---------- */

function renderPrograms() {
  $("programs-table").innerHTML = table(
    ["Program", "Trainer", ["Workouts", "num"], ["Exercises", "num"], ["Assigned", "num"], ["Logged", "num"], "Status", ""],
    state.programs.map(
      (item) => `
        <tr class="${item.id === state.selectedProgramId ? "selected" : ""}">
          <td><strong>${escapeHtml(item.title)}</strong>${item.description ? `<div class="muted small">${escapeHtml(item.description)}</div>` : ""}</td>
          <td>${escapeHtml(item.trainer_name || "–")}</td>
          <td class="num">${item.workout_count}</td>
          <td class="num">${item.exercise_count}</td>
          <td class="num">${item.assignment_count}</td>
          <td class="num">${item.session_count}</td>
          <td>${statusText(item.is_active)}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn-link" data-action="view-program" data-id="${item.id}">View</button>
              <button type="button" class="btn-link" data-action="toggle-program" data-id="${item.id}">${item.is_active ? "Deactivate" : "Activate"}</button>
              <button type="button" class="btn-link danger" data-action="delete-program" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>`,
    ),
    "No programs yet. Trainers create programs from their dashboard.",
  );
}

function renderAssignments() {
  const statusOptions = (current) =>
    Object.entries(STATUS_LABELS)
      .map(([value, label]) => `<option value="${value}" ${value === current ? "selected" : ""}>${label}</option>`)
      .join("");

  $("assignments-table").innerHTML = table(
    ["Client", "Program", "Trainer", "Status", "Due", ""],
    state.assignments.map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.client_name || item.client_username)}</td>
          <td>${escapeHtml(item.program_title)}</td>
          <td>${escapeHtml(item.trainer_name || "–")}</td>
          <td><select data-action="assignment-status" data-id="${item.id}" aria-label="Status">${statusOptions(item.status)}</select></td>
          <td><input type="date" data-action="assignment-due" data-id="${item.id}" value="${item.due_date ? escapeHtml(formatDate(item.due_date)) : ""}" aria-label="Due date" /></td>
          <td><div class="row-actions"><button type="button" class="btn-link danger" data-action="delete-assignment" data-id="${item.id}">Delete</button></div></td>
        </tr>`,
    ),
    "No assignments yet.",
  );
}

async function loadPrograms() {
  const [programs, assignments] = await Promise.all([admin("/programs"), admin("/assignments")]);
  state.programs = programs.data.programs || [];
  state.assignments = assignments.data.assignments || [];
  if (!state.users.length) await loadUsers();
  renderPrograms();
  renderAssignments();
  if (state.selectedProgramId) await viewProgram(state.selectedProgramId, { scroll: false });
}

async function viewProgram(id, { scroll = true } = {}) {
  if (document.querySelector('[data-panel="programs"]').hidden) {
    showTab("programs");
    state.selectedProgramId = Number(id);
    return;
  }
  state.selectedProgramId = Number(id);
  renderPrograms();

  const { data } = await admin(`/programs/${id}`);
  const { program, workouts, assignments } = data;
  const trainerOptions = trainers()
    .map((item) => `<option value="${item.id}" ${item.id === program.trainer_id ? "selected" : ""}>${escapeHtml(userName(item))}</option>`)
    .join("");

  const workoutBlocks = workouts.length
    ? workouts
        .map(
          (workout) => `
            <article class="mini-card">
              <h3 style="margin-top: 0">${escapeHtml(workout.name)}</h3>
              ${table(
                ["Exercise", "Target", ["Rest", "num"], "Notes"],
                workout.exercises.map(
                  (item) => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(targetLabel(item))}</td><td class="num">${item.rest_seconds ? `${item.rest_seconds}s` : "–"}</td><td class="muted">${escapeHtml(item.notes || "")}</td></tr>`,
                ),
                "No exercises in this workout.",
              )}
            </article>`,
        )
        .join("")
    : '<p class="muted">This program has no workouts yet.</p>';

  const container = $("program-detail");
  container.innerHTML = `
    <div class="section-header">
      <div>
        <h2>${escapeHtml(program.title)}</h2>
        <p class="muted small" style="margin: 4px 0 0">${escapeHtml(program.description || "No description")}</p>
      </div>
      <button type="button" class="btn-secondary" data-action="close-program">Close</button>
    </div>
    <div class="section-header">
      <label class="header-actions">
        <span class="muted small">Owned by</span>
        <select id="program-transfer-select">${trainerOptions}</select>
        <button type="button" class="btn-secondary" data-action="transfer-program" data-id="${program.id}">Transfer</button>
      </label>
      <span>${statusText(program.is_active)}</span>
    </div>
    <div class="stack">${workoutBlocks}</div>
    <h3>Assigned to</h3>
    ${table(
      ["Client", "Status", "Due"],
      assignments.map(
        (item) => `<tr><td>${escapeHtml(item.client_name)}</td><td>${escapeHtml(STATUS_LABELS[item.status] || item.status)}</td><td>${escapeHtml(formatDate(item.due_date))}</td></tr>`,
      ),
      "Not assigned to anyone.",
    )}`;
  container.hidden = false;
  if (scroll) container.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function updateProgram(id, body, message) {
  await run(async () => {
    await admin(`/programs/${id}`, { method: "PUT", body: JSON.stringify(body) });
    await loadPrograms();
  }, message);
}

async function deleteProgram(id) {
  const program = state.programs.find((item) => item.id === Number(id));
  if (!window.confirm(`Delete "${program?.title}"?\n\nIts ${program?.assignment_count || 0} assignment(s) and ${program?.session_count || 0} logged workout(s) will be permanently deleted.`)) return;
  await run(async () => {
    await admin(`/programs/${id}`, { method: "DELETE" });
    if (state.selectedProgramId === Number(id)) {
      state.selectedProgramId = null;
      $("program-detail").hidden = true;
    }
    await loadPrograms();
  }, "Program deleted");
}

document.addEventListener("change", (event) => {
  const { action, id } = event.target.dataset;
  if (action === "assignment-status") {
    run(() => admin(`/assignments/${id}`, { method: "PUT", body: JSON.stringify({ status: event.target.value }) }), "Status updated");
  } else if (action === "assignment-due") {
    run(() => admin(`/assignments/${id}`, { method: "PUT", body: JSON.stringify({ due_date: event.target.value || null }) }), "Due date updated");
  }
});

/* ---------- Exercises ---------- */

function renderExercises() {
  const term = $("exercise-search").value.trim().toLowerCase();
  const source = $("exercise-source-filter").value;
  const matches = state.exercises
    .filter((item) => !source || (source === "library" ? !item.created_by : item.created_by))
    .filter((item) => !term || `${item.name} ${item.category} ${item.equipment}`.toLowerCase().includes(term));

  $("exercise-count").textContent = `${matches.length} of ${state.exercises.length}`;
  $("exercises-table").innerHTML = table(
    ["Exercise", "Category", "Equipment", "Difficulty", "Source", ["Used in", "num"], ""],
    matches.map(
      (item) => `
        <tr>
          <td><strong>${escapeHtml(item.name)}</strong>${item.description ? `<div class="muted small">${escapeHtml(item.description)}</div>` : ""}</td>
          <td>${escapeHtml(item.category || "–")}</td>
          <td>${escapeHtml(item.equipment || "–")}</td>
          <td>${escapeHtml(item.difficulty)}</td>
          <td>${item.created_by ? `Trainer: ${escapeHtml(item.creator_name || "deleted user")}` : "Built-in library"}</td>
          <td class="num">${item.program_count} program(s)</td>
          <td><div class="row-actions"><button type="button" class="btn-link danger" data-action="delete-exercise" data-id="${item.id}">Delete</button></div></td>
        </tr>`,
    ),
    "No exercises match your filters.",
  );
}

async function loadExercises() {
  const { data } = await admin("/exercises");
  state.exercises = data.exercises || [];
  renderExercises();
}

$("exercise-search").addEventListener("input", renderExercises);
$("exercise-source-filter").addEventListener("change", renderExercises);

async function deleteExercise(id) {
  const exercise = state.exercises.find((item) => item.id === Number(id));
  const warning = exercise?.created_by
    ? ""
    : "\n\nThis is a built-in exercise. It will be added back the next time the server restarts unless it is also removed from database/exerciseLibrary.js.";
  if (!window.confirm(`Delete "${exercise?.name}"? It will be removed from ${exercise?.program_count || 0} program(s).${warning}`)) return;
  await run(async () => {
    await admin(`/exercises/${id}`, { method: "DELETE" });
    await loadExercises();
  }, "Exercise deleted");
}

/* ---------- Workout log ---------- */

async function loadActivity() {
  if (!state.users.length) await loadUsers();
  const query = new URLSearchParams();
  if ($("activity-client").value) query.set("client_id", $("activity-client").value);
  if ($("activity-trainer").value) query.set("trainer_id", $("activity-trainer").value);
  const { data } = await admin(`/sessions?${query}`);
  $("activity-list").innerHTML = renderSessionCards(data.sessions || [], { showClient: true, deletable: true });
}

$("activity-client").addEventListener("change", () => run(loadActivity));
$("activity-trainer").addEventListener("change", () => run(loadActivity));

/* ---------- Click actions ---------- */

document.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action], [data-delete-session]");
  if (!target || target.tagName === "SELECT" || target.tagName === "INPUT") return;
  const { action, id } = target.dataset;

  if (target.dataset.deleteSession) {
    if (!window.confirm("Delete this logged workout?")) return;
    run(async () => {
      await admin(`/sessions/${target.dataset.deleteSession}`, { method: "DELETE" });
      await loadActivity();
    }, "Workout deleted");
    return;
  }

  const actions = {
    "view-user": () => {
      if (document.querySelector('[data-panel="users"]').hidden) showTab("users");
      return run(() => viewUser(Number(id)));
    },
    "edit-user": () => openUserForm(findUser(id)),
    "reset-password": () => resetPassword(id),
    "toggle-user": () => toggleUser(id),
    "delete-user": () => deleteUser(id),
    "close-user": () => {
      state.selectedUserId = null;
      $("user-detail").hidden = true;
      renderUsers();
    },
    "view-program": () => run(() => viewProgram(Number(id))),
    "close-program": () => {
      state.selectedProgramId = null;
      $("program-detail").hidden = true;
      renderPrograms();
    },
    "toggle-program": () => {
      const program = state.programs.find((item) => item.id === Number(id));
      return updateProgram(id, { is_active: !program.is_active }, program.is_active ? "Program deactivated" : "Program activated");
    },
    "transfer-program": () =>
      updateProgram(id, { trainer_id: Number($("program-transfer-select").value) }, "Program transferred"),
    "delete-program": () => deleteProgram(id),
    "delete-assignment": () => {
      if (!window.confirm("Delete this assignment? The client's workout logs for it will also be deleted.")) return;
      return run(async () => {
        await admin(`/assignments/${id}`, { method: "DELETE" });
        await loadPrograms();
      }, "Assignment deleted");
    },
    "delete-exercise": () => deleteExercise(id),
  };
  actions[action]?.();
});

/* ---------- Startup ---------- */

$("sign-out-btn").addEventListener("click", signOut);
$("admin-info").textContent = `Signed in as ${user.name || user.username} (${user.email})`;

const initialTab = window.location.hash.slice(1);
run(async () => renderPlatformSummary((await admin("/dashboard")).data.summary));
loadUsers()
  .then(() => showTab(tabLoaders[initialTab] ? initialTab : "overview"))
  .catch((error) => showToast(error.message, true));
