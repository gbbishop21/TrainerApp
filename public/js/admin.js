const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user") || "{}");
let state = {
  users: [],
  exercises: [],
  plans: [],
  assignments: [],
  history: [],
  selectedUserId: null,
};

if (!token || !user?.is_admin) {
  window.location.href = "/";
}

async function api(path, options = {}) {
  const response = await fetch(`/admin${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.message || "Request failed");
  }
  return result;
}

function renderStats(data) {
  const stats = document.getElementById("stats");
  stats.innerHTML = "";
  const items = [
    { label: "Users", value: data.summary?.users ?? state.users.length },
    { label: "Programs", value: data.summary?.programs ?? state.plans.length },
    {
      label: "Assignments",
      value: data.summary?.assignments ?? state.assignments.length,
    },
    {
      label: "Exercises",
      value: data.summary?.exercises ?? state.exercises.length,
    },
  ];

  items.forEach((item) => {
    const el = document.createElement("div");
    el.className = "stat";
    el.innerHTML = `<strong>${item.value}</strong><div>${item.label}</div>`;
    stats.appendChild(el);
  });
}

function populateUserSelect(selectId) {
  const select = document.getElementById(selectId);
  if (!select) {
    return;
  }

  select.innerHTML = state.users
    .map(
      (item) =>
        `<option value="${item.id}" ${item.id === state.selectedUserId ? "selected" : ""}>${item.username || item.name}</option>`,
    )
    .join("");
}

function populatePlanSelect() {
  const planSelect = document.getElementById("plan-select");
  const assignmentSelect = document.getElementById("assignment-program-select");
  const options = state.plans.length
    ? state.plans
        .map((plan) => `<option value="${plan.id}">${plan.title}</option>`)
        .join("")
    : '<option value="">No plans available</option>';

  if (planSelect) {
    planSelect.innerHTML = options;
  }
  if (assignmentSelect) {
    assignmentSelect.innerHTML = options;
  }
}

function renderUsers(users) {
  state.users = users;
  const tbody = document.getElementById("users-table");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = users.length
    ? users
        .map(
          (userItem) => `
            <tr>
              <td>${userItem.username || "-"}</td>
              <td><a href="#" onclick="selectUser(${userItem.id}); return false;">${userItem.username || userItem.name}</a></td>
              <td>${userItem.email}</td>
              <td>${userItem.role}</td>
              <td>${userItem.is_active ? "Active" : "Inactive"}</td>
              <td class="actions">
                <button onclick="editUser(${JSON.stringify(userItem)})">Edit</button>
                <button onclick="resetPassword(${userItem.id})">Reset password</button>
                <button class="danger" onclick="deleteUser(${userItem.id})">Delete</button>
              </td>
            </tr>
          `,
        )
        .join("")
    : '<tr><td colspan="6" class="muted">No users found</td></tr>';

  populateUserSelect("plan-user-select");
}

function renderPrograms(programs) {
  state.plans = programs;
  const tbody = document.getElementById("plans-table");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = programs.length
    ? programs
        .map(
          (program) => `
            <tr>
              <td>${program.title}</td>
              <td>${program.description || "-"}</td>
              <td>${program.trainer_id}</td>
              <td>${program.is_active ? "Active" : "Inactive"}</td>
              <td class="actions">
                <button onclick="editProgram(${JSON.stringify(program)})">Edit</button>
                <button onclick="selectPlan(${program.id})">Use</button>
                <button class="danger" onclick="deleteProgram(${program.id})">Delete</button>
              </td>
            </tr>
          `,
        )
        .join("")
    : '<tr><td colspan="5" class="muted">No programs found</td></tr>';

  populatePlanSelect();
}

function renderExercises(exercises) {
  state.exercises = exercises;
  const tbody = document.getElementById("exercises-table");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = exercises.length
    ? exercises
        .map(
          (exercise) => `
      <tr>
        <td>${exercise.name}</td>
        <td>${exercise.category || "-"}</td>
        <td>${exercise.equipment || "-"}</td>
        <td>${exercise.difficulty || "-"}</td>
        <td class="actions">
          <button onclick="editExercise(${JSON.stringify(exercise)})">Edit</button>
          <button class="danger" onclick="deleteExercise(${exercise.id})">Delete</button>
        </td>
      </tr>
    `,
        )
        .join("")
    : '<tr><td colspan="5" class="muted">No exercises found</td></tr>';

  const exerciseSelect = document.getElementById("exercise-select");
  exerciseSelect.innerHTML = exercises
    .map(
      (exercise) => `<option value="${exercise.id}">${exercise.name}</option>`,
    )
    .join("");
}

function renderAssignments(assignments) {
  state.assignments = assignments;
  const tbody = document.getElementById("assignments-table");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = assignments.length
    ? assignments
        .map(
          (assignment) => `
            <tr>
              <td>${assignment.client_name || assignment.client_id}</td>
              <td>${assignment.program_title || assignment.workout_program_id}</td>
              <td>${assignment.status}</td>
              <td>${assignment.due_date || "-"}</td>
              <td class="actions">
                <button onclick="editAssignment(${JSON.stringify(assignment)})">Edit</button>
                <button class="danger" onclick="deleteAssignment(${assignment.id})">Delete</button>
              </td>
            </tr>
          `,
        )
        .join("")
    : '<tr><td colspan="5" class="muted">No assignments found</td></tr>';
}

function renderHistory(history) {
  state.history = history;
  const tbody = document.getElementById("history-table");
  if (!tbody) {
    return;
  }

  tbody.innerHTML = history.length
    ? history
        .map(
          (entry) => `
      <tr>
        <td>${entry.user_name || entry.client_id || "User"}</td>
        <td>${entry.log_date || entry.created_at || "-"}</td>
        <td>${entry.notes || entry.program_title || "-"}</td>
        <td>${entry.weight_kg || entry.body_fat_pct || "-"}</td>
      </tr>
    `,
        )
        .join("")
    : '<tr><td colspan="4" class="muted">No history available</td></tr>';
}

function renderSelectedUser() {
  const container = document.getElementById("selected-user-details");
  if (!container) {
    return;
  }

  if (!state.selectedUserId) {
    container.innerHTML =
      "Choose a user to see assigned programs, progress, and workout history.";
    return;
  }

  const user = state.users.find((item) => item.id === state.selectedUserId);
  if (!user) {
    container.innerHTML = "Selected user could not be found.";
    return;
  }

  const assignments = state.assignments.filter(
    (assignment) =>
      assignment.client_id === state.selectedUserId ||
      assignment.client_username === user.username ||
      assignment.client_name === user.name,
  );
  const historyEntries = state.history.filter(
    (entry) =>
      entry.client_id === state.selectedUserId || entry.user_name === user.username || entry.user_name === user.name,
  );

  container.innerHTML = `
    <strong>${user.username || user.name}</strong><br/>
    <span>Username: ${user.username || "-"}</span><br/>
    <span>Email: ${user.email}</span><br/>
    <span>Role: ${user.role}</span><br/>
    <span>Active: ${user.is_active ? "Yes" : "No"}</span><br/>
    <span>Scheduled workouts: ${assignments.length || 0}</span><br/>
    <span>History entries: ${historyEntries.length || 0}</span>
  `;
}

function selectUser(userId) {
  state.selectedUserId = userId;
  renderSelectedUser();
  const select = document.getElementById("plan-user-select");
  if (select) {
    select.value = userId;
  }
}

function selectPlan(planId) {
  const select = document.getElementById("plan-select");
  if (select) {
    select.value = planId;
  }
  const form = document.getElementById("create-plan-form");
  if (form) {
    form.plan_id.value = planId;
  }
  alert("Plan selected. You can now add exercises to it.");
}

async function createExercise(event) {
  event.preventDefault();
  const form = event.target;
  const payload = Object.fromEntries(new FormData(form).entries());
  const exerciseId = payload.exercise_id;
  delete payload.exercise_id;

  const exercisePayload = {
    name: payload.name,
    description: payload.description,
    category: payload.category,
    equipment: payload.equipment,
    difficulty: payload.difficulty,
  };

  const result = exerciseId
    ? await api(`/exercises/${exerciseId}`, {
        method: "PUT",
        body: JSON.stringify(exercisePayload),
      })
    : await api("/exercises", {
        method: "POST",
        body: JSON.stringify(exercisePayload),
      });

  alert(result.message || "Exercise saved");
  form.reset();
  loadDashboard();
}

async function loadDashboard() {
  const data = await api("/dashboard");
  const users = data.data.users || [];
  const programs = data.data.programs || [];
  const assignments = data.data.assignments || [];
  const exercises = data.data.exercises || [];
  const history = data.data.history || [];

  renderStats(data.data);
  renderUsers(users);
  renderPrograms(programs);
  renderAssignments(assignments);
  renderExercises(exercises);
  renderHistory(history);
  renderSelectedUser();
}

async function createUser(event) {
  event.preventDefault();
  const form = event.target;
  const payload = Object.fromEntries(new FormData(form).entries());
  const userId = payload.user_id;
  payload.is_admin = payload.is_admin === "true";
  payload.is_active = payload.is_active === "true";
  payload.trainer_id = payload.trainer_id ? Number(payload.trainer_id) : null;
  delete payload.user_id;

  const result = userId
    ? await api(`/users/${userId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    : await api("/users", { method: "POST", body: JSON.stringify(payload) });

  const message = document.getElementById("user-message");
  if (message) {
    message.textContent = result.message || "User saved";
  }
  form.reset();
  loadDashboard();
}

async function createProgram(event) {
  event.preventDefault();
  const form = event.target;
  const payload = Object.fromEntries(new FormData(form).entries());
  const planId = payload.plan_id;
  const selectedUserId = payload.client_id ? Number(payload.client_id) : null;

  const programPayload = {
    title: payload.title,
    description: payload.notes || "",
    is_active: true,
    trainer_id: user?.id || null,
  };

  const result = planId
    ? await api(`/programs/${planId}`, {
        method: "PUT",
        body: JSON.stringify(programPayload),
      })
    : await api("/programs", {
        method: "POST",
        body: JSON.stringify(programPayload),
      });

  const createdProgram = result.data?.program || null;
  if (selectedUserId && createdProgram) {
    await api("/assignments", {
      method: "POST",
      body: JSON.stringify({
        client_id: selectedUserId,
        workout_program_id: createdProgram.id,
        due_date: payload.due_date || null,
        status: payload.status || "assigned",
        notes: payload.notes || "",
      }),
    });
  }

  alert(result.message || "Plan saved");
  form.reset();
  loadDashboard();
}

async function createAssignment(event) {
  event.preventDefault();
  const form = event.target;
  const payload = Object.fromEntries(new FormData(form).entries());
  const assignmentId = payload.assignment_id;
  payload.client_id = Number(payload.client_id);
  payload.workout_program_id = Number(payload.workout_program_id);
  delete payload.assignment_id;

  const result = assignmentId
    ? await api(`/assignments/${assignmentId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      })
    : await api("/assignments", {
        method: "POST",
        body: JSON.stringify(payload),
      });

  alert(result.message || "Assignment saved");
  form.reset();
  loadDashboard();
}

function editUser(user) {
  const form = document.getElementById("create-user-form");
  form.user_id.value = user.id;
  form.username.value = user.username || "";
  form.name.value = user.name || "";
  form.email.value = user.email || "";
  form.role.value = user.role || "client";
  form.trainer_id.value = user.trainer_id || "";
  form.is_active.value = user.is_active ? "true" : "false";
  form.is_admin.value = user.is_admin ? "true" : "false";
}

async function deleteUser(userId) {
  if (!confirm("Delete this user?")) {
    return;
  }

  const result = await api(`/users/${userId}`, {
    method: "DELETE",
  });
  alert(result.message || "User deleted");
  loadDashboard();
}

function editProgram(program) {
  const form = document.getElementById("create-plan-form");
  form.plan_id.value = program.id;
  form.title.value = program.title || "";
  form.notes.value = program.description || "";
  form.client_id.value = program.client_id || "";
  form.due_date.value = program.due_date || "";
  form.status.value = program.status || "assigned";
}

function editExercise(exercise) {
  const form = document.getElementById("create-exercise-form");
  form.exercise_id.value = exercise.id;
  form.name.value = exercise.name || "";
  form.category.value = exercise.category || "";
  form.equipment.value = exercise.equipment || "";
  form.difficulty.value = exercise.difficulty || "beginner";
  form.description.value = exercise.description || "";
}

function editAssignment(assignment) {
  const form = document.getElementById("create-assignment-form");
  form.assignment_id.value = assignment.id;
  form.client_id.value = assignment.client_id || "";
  form.workout_program_id.value = assignment.workout_program_id || "";
  form.due_date.value = assignment.due_date || "";
  form.status.value = assignment.status || "assigned";
  form.notes.value = assignment.notes || "";
}

async function deleteAssignment(assignmentId) {
  if (!confirm("Delete this assignment?")) {
    return;
  }

  const result = await api(`/assignments/${assignmentId}`, {
    method: "DELETE",
  });
  alert(result.message || "Assignment deleted");
  loadDashboard();
}

async function deleteProgram(programId) {
  if (!confirm("Delete this program?")) {
    return;
  }

  const result = await api(`/programs/${programId}`, {
    method: "DELETE",
  });
  alert(result.message || "Program deleted");
  loadDashboard();
}

async function deleteExercise(exerciseId) {
  if (!confirm("Delete this exercise?")) {
    return;
  }

  const result = await api(`/exercises/${exerciseId}`, {
    method: "DELETE",
  });
  alert(result.message || "Exercise deleted");
  loadDashboard();
}

async function resetPassword(userId) {
  const password = prompt("Enter a new password");
  if (!password) {
    return;
  }

  const result = await api(`/users/${userId}/password`, {
    method: "PUT",
    body: JSON.stringify({ password }),
  });
  alert(result.message || "Password updated");
}

const createUserForm = document.getElementById("create-user-form");
const createPlanForm = document.getElementById("create-plan-form");
const createExerciseForm = document.getElementById("create-exercise-form");
const createAssignmentForm = document.getElementById("create-assignment-form");

createUserForm?.addEventListener("submit", createUser);
createPlanForm?.addEventListener("submit", createProgram);
createExerciseForm?.addEventListener("submit", createExercise);
createAssignmentForm?.addEventListener("submit", createAssignment);
document
  .getElementById("cancel-user-edit")
  ?.addEventListener("click", () => createUserForm?.reset());
document
  .getElementById("cancel-program-edit")
  ?.addEventListener("click", () => createPlanForm?.reset());
document
  .getElementById("cancel-assignment-edit")
  ?.addEventListener("click", () => createAssignmentForm?.reset());
document
  .getElementById("cancel-exercise-edit")
  ?.addEventListener("click", () => createExerciseForm?.reset());
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document
      .querySelectorAll(".panel")
      .forEach((panel) => panel.classList.remove("active"));
    document
      .querySelectorAll(".tab")
      .forEach((item) => item.classList.remove("active"));
    document.getElementById(tab.dataset.panel).classList.add("active");
    tab.classList.add("active");
  });
});

document
  .getElementById("new-user-btn")
  ?.addEventListener("click", () =>
    document
      .getElementById("create-user-form")
      .scrollIntoView({ behavior: "smooth" }),
  );
document
  .getElementById("new-plan-btn")
  ?.addEventListener("click", () =>
    document
      .getElementById("create-plan-form")
      .scrollIntoView({ behavior: "smooth" }),
  );
document
  .getElementById("new-exercise-btn")
  ?.addEventListener("click", () =>
    document
      .getElementById("create-exercise-form")
      .scrollIntoView({ behavior: "smooth" }),
  );

document
  .getElementById("exercise-builder-form")
  ?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const payload = Object.fromEntries(new FormData(form).entries());
    const planId =
      payload.plan_id ||
      document.getElementById("create-plan-form").plan_id.value ||
      null;
    if (!planId) {
      alert("Create or select a plan first.");
      return;
    }

    const result = await api(`/programs/${planId}/exercises`, {
      method: "POST",
      body: JSON.stringify({
        exercise_id: payload.exercise_id,
        order_index: 1,
        sets: payload.sets,
        reps: payload.reps,
        duration_minutes: null,
        rest_seconds: payload.rest_seconds || null,
        notes: payload.notes,
      }),
    });
    alert(result.message || "Exercise added to plan");
    form.reset();
    loadDashboard();
  });

loadDashboard().catch((error) => {
  alert(error.message);
});
