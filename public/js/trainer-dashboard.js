const token = localStorage.getItem("token");
const user = JSON.parse(localStorage.getItem("user") || "{}");

const info = document.getElementById("trainer-info");
const summary = document.getElementById("trainer-summary");
const clientsContainer = document.getElementById("trainer-clients");
const programsContainer = document.getElementById("trainer-programs");
const assignmentsContainer = document.getElementById("trainer-assignments");
const clientSelect = document.getElementById("trainer-client-select");
const programSelect = document.getElementById("trainer-program-select");

const createClientForm = document.getElementById("create-client-form");
const createProgramForm = document.getElementById("create-program-form");
const assignProgramForm = document.getElementById("assign-program-form");

if (!token || !user.id || user.role !== "trainer") {
  window.location.href = "/";
}

function api(path, options = {}) {
  return fetch(`/trainer${path}`, {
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

  summary.innerHTML = [
    `<li>${data.clientCount || 0} client(s)</li>`,
    `<li>${data.programCount || 0} program(s)</li>`,
    `<li>${data.assignmentCount || 0} assignment(s)</li>`,
  ].join("");
}

function userLabel(userItem) {
  return userItem.username ? `${userItem.username} (${userItem.name})` : userItem.name;
}

function renderClients(clients) {
  if (!clientsContainer) {
    return;
  }

  clientsContainer.innerHTML = clients.length
    ? clients
        .map(
          (client) => `
            <article class="mini-card">
              <strong>${userLabel(client)}</strong>
              <p>${client.email}</p>
              <p><strong>Status:</strong> ${client.role}</p>
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No clients found.</p>';

  if (clientSelect) {
    clientSelect.innerHTML = clients.length
      ? clients
          .map((client) => `<option value="${client.id}">${userLabel(client)}</option>`)
          .join("")
      : '<option value="">No clients available</option>';
  }
}

function renderPrograms(programs) {
  if (!programsContainer) {
    return;
  }

  programsContainer.innerHTML = programs.length
    ? programs
        .map(
          (program) => `
            <article class="mini-card">
              <strong>${program.title}</strong>
              <p>${program.description || "No description provided."}</p>
              <p><strong>Active:</strong> ${program.is_active ? "Yes" : "No"}</p>
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No programs yet.</p>';

  if (programSelect) {
    programSelect.innerHTML = programs.length
      ? programs
          .map(
            (program) => `<option value="${program.id}">${program.title}</option>`,
          )
          .join("")
      : '<option value="">No programs available</option>';
  }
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
                <strong>${assignment.client_username || assignment.client_name || assignment.client_id}</strong>
                <span class="pill">${assignment.status || "assigned"}</span>
              </div>
              <p>${assignment.program_title || "Workout program"}</p>
              <p><strong>Due:</strong> ${assignment.due_date || "Not set"}</p>
              <p><strong>Notes:</strong> ${assignment.notes || "None"}</p>
            </article>
          `,
        )
        .join("")
    : '<p class="muted">No assignments yet.</p>';
}

async function loadDashboard() {
  const result = await api("/dashboard");
  const data = result.data || {};

  if (info) {
    info.textContent = `Signed in as ${user.username || user.name} (${user.email})`;
  }

  renderSummary(data);
  renderClients(data.clients || []);
  renderPrograms(data.programs || []);
  renderAssignments(data.assignments || []);
}

createClientForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.target).entries());

  await api("/clients", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  createClientForm.reset();
  await loadDashboard();
});

createProgramForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.target).entries());

  await fetch("/workouts/programs", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  }).then(async (response) => {
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.message || "Request failed");
    }
    return result;
  });

  createProgramForm.reset();
  await loadDashboard();
});

assignProgramForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(new FormData(event.target).entries());

  await fetch(`/workouts/programs/${payload.workout_program_id}/assign`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      client_id: payload.client_id,
      due_date: payload.due_date || null,
      status: payload.status || "assigned",
      notes: payload.notes || "",
    }),
  }).then(async (response) => {
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.message || "Request failed");
    }
    return result;
  });

  assignProgramForm.reset();
  await loadDashboard();
});

document.getElementById("refresh-trainer-btn")?.addEventListener("click", () => {
  loadDashboard().catch((error) => {
    window.alert(error.message);
  });
});

loadDashboard().catch((error) => {
  window.alert(error.message);
});
