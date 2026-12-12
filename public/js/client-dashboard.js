const user = JSON.parse(localStorage.getItem("user") || "{}");

// Page guard for convenience only; the server checks the sign-in cookie on every request.
if (!user.id || user.role !== "client") {
  window.location.href = "/";
}

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const state = {
  assignments: [],
  sessions: [],
  logs: [],
  lifts: [],
  stats: null,
  client: null,
  selectedAssignmentId: null,
  selectedWorkoutId: null,
  openExerciseId: null,
  // In-progress workout: program_exercise_id -> { done, note, sets: [{ weight_kg, reps }] }
  // Weights are kept in kg ("" when blank) so a unit switch never changes them.
  entries: new Map(),
};

/* ---------- Per-device storage (draft workouts, logging mode) ---------- */

function storageGet(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function storageSet(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable (private mode); drafts just won't survive a reload.
  }
}

const modeKey = `trainerapp:log-mode:${user.id}`;
const draftKey = () => `trainerapp:draft:${user.id}:${state.selectedAssignmentId}:${state.selectedWorkoutId}`;

let mode = storageGet(modeKey, "simple") === "advanced" ? "advanced" : "simple";

function saveDraft() {
  const entries = [...state.entries.entries()];
  storageSet(
    draftKey(),
    entries.length || $("session-note").value
      ? { entries, note: $("session-note").value, date: $("session-date").value }
      : null,
  );
}

function loadDraft() {
  const draft = storageGet(draftKey(), null);
  state.entries = new Map(draft?.entries || []);
  $("session-note").value = draft?.note || "";
  $("session-date").value = draft?.date || todayIso();
}

/* ---------- Lookups ---------- */

const selectedAssignment = () => state.assignments.find((item) => item.id === state.selectedAssignmentId);
const selectedWorkout = () => selectedAssignment()?.workouts.find((item) => item.id === state.selectedWorkoutId);
const workoutStats = (workoutId) => state.stats?.workouts.find((item) => item.workout_id === workoutId);
const bestFor = (name) => {
  const previousLifts = state.lifts
    .filter((lift) => lift.exercise_name === name)
    .map((lift) => Number(lift.weight_kg))
    .filter((weight) => Number.isFinite(weight) && weight > 0);
  return previousLifts.length ? Math.max(...previousLifts) : null;
};

function entrySetsLogged(entry) {
  return (entry?.sets || []).filter((set) => set.weight_kg !== "" || set.reps !== "");
}

function entryTopKg(entry) {
  const weights = entrySetsLogged(entry).map((set) => Number(set.weight_kg)).filter((kg) => kg > 0);
  return weights.length ? Math.max(...weights) : null;
}

// A personal best beats the best weight from a previously completed workout.
function isPersonalBest(item, entry) {
  const top = entryTopKg(entry);
  const best = bestFor(item.name);
  return top !== null && best !== null && top > best;
}

function latestBodyweight() {
  return [...state.logs]
    .filter((log) => log.weight_kg !== null && log.weight_kg !== undefined && log.weight_kg !== "")
    .sort((a, b) => String(b.log_date).localeCompare(String(a.log_date)))[0];
}

function reachedBodyweightGoal(previousWeightKg, currentWeightKg, goalWeightKg) {
  const previous = Number(previousWeightKg);
  const current = Number(currentWeightKg);
  const goal = Number(goalWeightKg);
  if (![current, goal].every(Number.isFinite) || goal <= 0) return false;
  if (Math.abs(current - goal) < 0.01) return !Number.isFinite(previous) || Math.abs(previous - goal) >= 0.01;
  if (!Number.isFinite(previous) || Math.abs(previous - goal) < 0.01) return false;
  return previous > goal ? current <= goal : current >= goal;
}

/* ---------- Player card ---------- */

function renderPlayer() {
  const stats = state.stats;
  const level = levelFor(xpFromStats(stats));
  const badges = evaluateBadges(stats, state.assignments);
  const streak = weekStreak(stats.dates);

  $("avatar").textContent = (user.name || user.username || "?").trim().charAt(0).toUpperCase();
  $("player-name").textContent = user.name || user.username;
  $("level-badge").textContent = `Lv ${level.level}`;
  $("level-title").textContent = level.title;
  $("xp-fill").style.width = `${Math.round(level.progress * 100)}%`;
  $("xp-bar").setAttribute("aria-valuenow", Math.round(level.progress * 100));
  $("xp-text").textContent = `${level.intoLevel} / ${level.levelSize} XP · ${level.toNext} XP to level ${level.level + 1}`;

  const tiles = [
    ["🔥", streak, "week streak"],
    ["📅", workoutsThisWeek(stats.dates), "this week"],
    ["🏋️", stats.sessions, stats.sessions === 1 ? "workout" : "workouts"],
    ["⚡", level.xp, "total XP"],
    ["🏆", `${badges.filter((badge) => badge.unlocked).length}/${badges.length}`, "trophies"],
  ];
  $("player-stats").innerHTML = tiles
    .map(
      ([icon, value, label]) => `
        <div class="stat-chip">
          <span class="stat-icon" aria-hidden="true">${icon}</span>
          <strong>${escapeHtml(value)}</strong>
          <span>${escapeHtml(label)}</span>
        </div>`,
    )
    .join("");
}

/* ---------- Step 1: programs ---------- */

function programProgress(assignment) {
  if (!assignment.workouts.length) return 0;
  const done = assignment.workouts.filter((workout) => workoutStats(workout.id)).length;
  return done / assignment.workouts.length;
}

function renderPrograms() {
  if (!state.assignments.length) {
    $("program-deck").innerHTML =
      '<div class="empty-state">No programs yet — your trainer will assign one soon. 💪</div>';
    return;
  }

  $("program-deck").innerHTML = state.assignments
    .map((assignment) => {
      const percent = Math.round(programProgress(assignment) * 100);
      return `
        <div class="game-card program-tile ${assignment.id === state.selectedAssignmentId ? "active" : ""}" data-assignment="${assignment.id}" role="button" tabindex="0">
          <div class="ring" style="--p:${percent}" aria-hidden="true"><span>${percent}%</span></div>
          <div class="tile-body">
            <strong>${escapeHtml(assignment.program_title)}</strong>
            <span class="muted small">Coach ${escapeHtml(assignment.trainer_name || assignment.trainer_username || "-")}</span>
            <span class="muted small">${assignment.workouts.length} workout(s) · ${percent}% explored</span>
          </div>
          <button type="button" class="btn-secondary feedback-open-btn" data-feedback-assignment="${assignment.id}">Feedback</button>
        </div>`;
    })
    .join("");
}

$("program-deck").addEventListener("click", (event) => {
  const feedbackButton = event.target.closest("[data-feedback-assignment]");
  if (feedbackButton) {
    openClientFeedback(Number(feedbackButton.dataset.feedbackAssignment));
    return;
  }
  const card = event.target.closest("[data-assignment]");
  if (!card) return;
  state.selectedAssignmentId = Number(card.dataset.assignment);
  state.selectedWorkoutId = null;
  renderPrograms();
  renderWorkouts();
  $("session-board").hidden = true;
  $("workout-section").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
});

const feedbackDialog = $("feedback-dialog");
let feedbackAssignmentId = null;

function renderFeedbackMessage(item) {
  return `<article class="feedback-message ${Number(item.author_id) === Number(user.id) ? "feedback-outgoing" : "feedback-incoming"}">
    <div>${escapeHtml(item.message)}</div><small>${escapeHtml(item.author_name || item.author_username || "User")} · ${escapeHtml(formatDate(item.created_at))}</small>
  </article>`;
}

async function openClientFeedback(assignmentId) {
  feedbackAssignmentId = assignmentId;
  const assignment = state.assignments.find((item) => Number(item.id) === assignmentId);
  $("feedback-subtitle").textContent = assignment?.program_title || "Program feedback";
  $("feedback-messages").innerHTML = '<p class="muted">Loading feedback…</p>';
  feedbackDialog.showModal();
  try {
    const { data } = await apiRequest(`/client/assignments/${assignmentId}/feedback`);
    $("feedback-messages").innerHTML = data.feedback.length
      ? data.feedback.map(renderFeedbackMessage).join("")
      : '<p class="muted">No feedback yet.</p>';
    $("feedback-messages").scrollTop = $("feedback-messages").scrollHeight;
  } catch (error) {
    $("feedback-messages").innerHTML = `<p class="toast-error">${escapeHtml(error.message)}</p>`;
  }
}

document.querySelectorAll("[data-feedback-close]").forEach((button) => {
  button.addEventListener("click", () => feedbackDialog.close());
});

$("feedback-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = $("feedback-input");
  const message = input.value.trim();
  if (!message) return;
  try {
    await apiRequest(`/client/assignments/${feedbackAssignmentId}/feedback`, {
      method: "POST",
      body: JSON.stringify({ message }),
    });
    input.value = "";
    await openClientFeedback(feedbackAssignmentId);
  } catch (error) {
    showToast(error.message, true);
  }
});

/* ---------- Step 2: workouts ---------- */

// Suggest the workout done least recently (never-done workouts first).
function recommendedWorkoutId(assignment) {
  const ranked = [...assignment.workouts].sort((a, b) => {
    const lastA = workoutStats(a.id)?.last_done || "";
    const lastB = workoutStats(b.id)?.last_done || "";
    return lastA.localeCompare(lastB) || a.order_index - b.order_index;
  });
  return ranked[0]?.id ?? null;
}

function renderWorkouts() {
  const assignment = selectedAssignment();
  $("workout-section").hidden = !assignment;
  if (!assignment) return;

  $("program-meta").textContent = [assignment.program_title, assignment.notes].filter(Boolean).join(" — ");

  if (!assignment.workouts.length) {
    $("workout-deck").innerHTML =
      '<div class="empty-state">Your trainer hasn\'t added workouts to this program yet.</div>';
    return;
  }

  const upNext = recommendedWorkoutId(assignment);
  $("workout-deck").innerHTML = assignment.workouts
    .map((workout) => {
      const done = workoutStats(workout.id);
      const xp = XP_RULES.workout + workout.exercises.length * XP_RULES.exercise;
      return `
        <button type="button" class="game-card workout-tile ${workout.id === state.selectedWorkoutId ? "active" : ""}" data-workout="${workout.id}">
          ${workout.id === upNext ? '<span class="ribbon">Up next</span>' : ""}
          <strong>${escapeHtml(workout.name)}</strong>
          <span class="muted small">${workout.exercises.length} exercise(s)</span>
          <span class="xp-pill">+${xp} XP</span>
          <span class="muted small">${done ? `✓ Done ×${done.times} · last ${escapeHtml(done.last_done)}` : "✨ New"}</span>
        </button>`;
    })
    .join("");
}

$("workout-deck").addEventListener("click", (event) => {
  const card = event.target.closest("[data-workout]");
  if (!card) return;
  state.selectedWorkoutId = Number(card.dataset.workout);
  loadDraft();
  renderWorkouts();
  renderBoard();
  $("session-board").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
});

/* ---------- Step 3: session board ---------- */

function renderModeToggle() {
  document.querySelectorAll(".mode-toggle [data-mode]").forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active);
  });
  $("mode-hint").textContent =
    mode === "simple"
      ? "Simple: tap an exercise, leave a quick note if you like, and mark it done."
      : "Advanced: record the weight and reps for every set, plus notes for your trainer.";
}

document.querySelector(".mode-toggle").addEventListener("click", (event) => {
  const next = event.target.closest("[data-mode]")?.dataset.mode;
  if (!next || next === mode) return;
  mode = next;
  storageSet(modeKey, mode);
  renderModeToggle();
});

function exerciseSummary(entry) {
  if (!entry?.done) return '<span class="tap-hint">Tap to log</span>';
  const sets = entrySetsLogged(entry);
  const parts = [];
  if (sets.length) {
    const top = entryTopKg(entry);
    parts.push(`${sets.length} set${sets.length === 1 ? "" : "s"}${top ? ` · top ${formatWeight(top)}` : ""}`);
  }
  if (entry.note?.trim()) parts.push(`“${entry.note.trim()}”`);
  return `<span class="done-summary clamp-2">${escapeHtml(parts.join(" · ") || "Done")}</span>`;
}

function renderBoard() {
  const workout = selectedWorkout();
  $("session-board").hidden = !workout;
  if (!workout) return;

  $("board-title").textContent = workout.name;
  renderModeToggle();

  const total = workout.exercises.length;
  const doneCount = workout.exercises.filter((item) => state.entries.get(item.id)?.done).length;
  const xp = sessionXp(workout.exercises.map((item) => state.entries.get(item.id) || {}));
  $("board-progress-fill").style.width = `${total ? (doneCount / total) * 100 : 0}%`;
  $("board-progress-text").innerHTML = `<strong>${doneCount}/${total}</strong> done${xp ? ` · <span class="xp-text">+${xp} XP</span> on finish` : ""}`;
  $("finish-btn").disabled = doneCount === 0;
  $("finish-btn").textContent = doneCount === total && total ? "Finish workout 🎉" : "Finish workout";

  $("exercise-deck").innerHTML = total
    ? workout.exercises
        .map((item, index) => {
          const entry = state.entries.get(item.id);
          const best = bestFor(item.name);
          const pb = entry?.done && isPersonalBest(item, entry);
          return `
            <button type="button" class="game-card exercise-card ${entry?.done ? "done" : ""}" data-exercise="${item.id}" aria-label="${escapeHtml(item.name)}${entry?.done ? ", done" : ""}">
              <span class="card-number">${index + 1}</span>
              ${entry?.done ? '<span class="stamp" aria-hidden="true">✓</span>' : ""}
              ${pb ? '<span class="pb-flag">New PB!</span>' : ""}
              <strong class="card-title">${escapeHtml(item.name)}</strong>
              <span class="muted small">${escapeHtml([item.category, item.equipment].filter(Boolean).join(" · "))}</span>
              <span class="target-chip">${escapeHtml(targetLabel(item))}</span>
              ${best !== null ? `<span class="muted small">Best: ${escapeHtml(formatWeight(best))}</span>` : ""}
              ${exerciseSummary(entry)}
            </button>`;
        })
        .join("")
    : '<div class="empty-state">No exercises in this workout yet.</div>';
}

$("exercise-deck").addEventListener("click", (event) => {
  const card = event.target.closest("[data-exercise]");
  if (card) openExercise(Number(card.dataset.exercise));
});

$("session-date").addEventListener("change", saveDraft);
$("session-note").addEventListener("input", saveDraft);

/* ---------- Exercise dialog ---------- */

const dialog = $("exercise-dialog");

function setRowHtml(set, index, item) {
  const weightHint = item.target_weight_kg !== null ? toDisplayWeight(item.target_weight_kg) : getWeightUnit();
  return `
    <div class="set-line" data-set-row>
      <span class="set-num">Set ${index + 1}</span>
      <input type="number" min="0" step="any" name="weight" inputmode="decimal" value="${set.weight_kg === "" ? "" : toDisplayWeight(set.weight_kg)}" placeholder="${escapeHtml(weightHint)}" aria-label="Set ${index + 1} weight in ${getWeightUnit()}" />
      <input type="number" min="0" step="1" name="reps" inputmode="numeric" value="${escapeHtml(set.reps)}" placeholder="${escapeHtml(item.reps)}" aria-label="Set ${index + 1} reps" />
    </div>`;
}

function openExercise(id) {
  const item = selectedWorkout()?.exercises.find((exercise) => exercise.id === id);
  if (!item) return;
  state.openExerciseId = id;
  const entry = state.entries.get(id) || { done: false, note: "", sets: [] };
  const best = bestFor(item.name);

  const sets = entry.sets?.length
    ? entry.sets
    : Array.from({ length: Math.max(1, Number(item.sets) || 1) }, () => ({ weight_kg: "", reps: "" }));

  const advanced =
    mode === "advanced"
      ? `
        <div class="set-header muted small"><span></span><span>Weight (${getWeightUnit()})</span><span>Reps</span></div>
        <div id="dialog-sets">${sets.map((set, index) => setRowHtml(set, index, item)).join("")}</div>
        <div class="dialog-row-actions">
          <button type="button" class="btn-secondary" data-dialog="add-set">+ Add set</button>
          <button type="button" class="btn-secondary" data-dialog="fill-targets">Fill in targets</button>
        </div>`
      : "";

  dialog.innerHTML = `
    <form method="dialog" class="dialog-body" id="exercise-form">
      <div class="dialog-head">
        <div>
          <h2 id="dialog-title">${escapeHtml(item.name)}</h2>
          <p class="muted small">${escapeHtml([item.category, item.equipment].filter(Boolean).join(" · "))}</p>
        </div>
        <button type="button" class="dialog-close" data-dialog="close" aria-label="Close">×</button>
      </div>

      <div class="target-row">
        <div><span class="muted small">Target</span><strong>${escapeHtml(targetLabel(item))}</strong></div>
        ${item.rest_seconds ? `<div><span class="muted small">Rest</span><strong>${escapeHtml(item.rest_seconds)}s</strong></div>` : ""}
        ${best !== null ? `<div><span class="muted small">Your best</span><strong>${escapeHtml(formatWeight(best))}</strong></div>` : ""}
      </div>
      ${item.notes ? `<p class="coach-note"><strong>Coach:</strong> ${escapeHtml(item.notes)}</p>` : ""}
      ${item.description ? `<p class="muted small">${escapeHtml(item.description)}</p>` : ""}

      ${advanced}

      <label class="dialog-note"><span>${mode === "simple" ? "Anything to note?" : "Notes"} <span class="muted">(optional)</span></span>
        <textarea name="note" rows="3" placeholder="How did it feel? Too easy, too heavy, any pain?">${escapeHtml(entry.note || "")}</textarea>
      </label>

      <div class="dialog-actions">
        ${entry.done ? '<button type="button" class="btn-link" data-dialog="undo">Mark as not done</button>' : "<span></span>"}
        <button type="submit" class="done-btn">${entry.done ? "Save changes" : "Mark done ✓"}</button>
      </div>
    </form>`;

  dialog.showModal();
  dialog.querySelector(mode === "advanced" ? '[name="weight"]' : "textarea")?.focus();
}

// Reads the dialog's set rows; `unit` is the unit the weights were typed in.
function readDialogSets(unit = getWeightUnit()) {
  return [...dialog.querySelectorAll("[data-set-row]")].map((row) => {
    const value = row.querySelector('[name="weight"]').value;
    const kg = unit === "lb" ? Number(value) * KG_PER_LB : Number(value);
    return {
      weight_kg: value === "" ? "" : Math.round(kg * 100) / 100,
      reps: row.querySelector('[name="reps"]').value,
    };
  });
}

dialog.addEventListener("click", (event) => {
  // Clicking the backdrop closes the dialog.
  if (event.target === dialog) {
    dialog.close();
    return;
  }
  const action = event.target.closest("[data-dialog]")?.dataset.dialog;
  const item = selectedWorkout()?.exercises.find((exercise) => exercise.id === state.openExerciseId);
  if (!action || !item) return;

  if (action === "close") {
    dialog.close();
  } else if (action === "add-set") {
    const container = dialog.querySelector("#dialog-sets");
    const count = container.querySelectorAll("[data-set-row]").length;
    container.insertAdjacentHTML("beforeend", setRowHtml({ weight_kg: "", reps: "" }, count, item));
    container.lastElementChild.querySelector("input").focus();
  } else if (action === "fill-targets") {
    const reps = /^\d+$/.test(item.reps) ? item.reps : "";
    dialog.querySelectorAll("[data-set-row]").forEach((row) => {
      if (item.target_weight_kg !== null && !row.querySelector('[name="weight"]').value) {
        row.querySelector('[name="weight"]').value = toDisplayWeight(item.target_weight_kg);
      }
      if (reps && !row.querySelector('[name="reps"]').value) {
        row.querySelector('[name="reps"]').value = reps;
      }
    });
  } else if (action === "undo") {
    const entry = state.entries.get(item.id);
    if (entry) entry.done = false;
    saveDraft();
    dialog.close();
    renderBoard();
  }
});

dialog.addEventListener("submit", (event) => {
  event.preventDefault();
  const item = selectedWorkout()?.exercises.find((exercise) => exercise.id === state.openExerciseId);
  if (!item) return;

  const previous = state.entries.get(item.id);
  const wasDone = Boolean(previous?.done);
  const entry = {
    done: true,
    note: dialog.querySelector('[name="note"]').value,
    // Simple mode keeps any sets entered earlier in advanced mode.
    sets: mode === "advanced" ? readDialogSets() : previous?.sets || [],
  };
  state.entries.set(item.id, entry);
  saveDraft();
  dialog.close();
  renderBoard();

  if (!wasDone) {
    const gained =
      XP_RULES.exercise +
      entrySetsLogged(entry).length * XP_RULES.set +
      (entry.note.trim() ? XP_RULES.note : 0);
    showToast(
      isPersonalBest(item, entry)
        ? `New personal best on ${item.name}! 🎉 +${gained} XP`
        : `${item.name} done! +${gained} XP`,
    );
    $("exercise-deck").querySelector(`[data-exercise="${item.id}"]`)?.classList.add("just-done");
  }
});

/* ---------- Finish workout ---------- */

$("finish-btn").addEventListener("click", async () => {
  const workout = selectedWorkout();
  const assignment = selectedAssignment();
  if (!workout || !assignment) return;

  const doneItems = workout.exercises.filter((item) => state.entries.get(item.id)?.done);
  const exercises = doneItems.map((item) => {
    const entry = state.entries.get(item.id);
    return {
      program_exercise_id: item.id,
      note: entry.note,
      sets: entrySetsLogged(entry).map((set, index) => ({
        set_number: index + 1,
        weight_kg: set.weight_kg,
        reps: set.reps,
      })),
    };
  });
  // Captured now: the draft is cleared once the workout saves.
  const personalBests = doneItems
    .filter((item) => isPersonalBest(item, state.entries.get(item.id)))
    .map((item) => ({ name: item.name, kg: entryTopKg(state.entries.get(item.id)) }));
  const earned = sessionXp(doneItems.map((item) => state.entries.get(item.id)));
  const before = {
    level: levelFor(xpFromStats(state.stats)).level,
    badges: new Set(
      evaluateBadges(state.stats, state.assignments)
        .filter((badge) => badge.unlocked)
        .map((badge) => badge.id),
    ),
  };

  $("finish-btn").disabled = true;
  try {
    await apiRequest("/client/sessions", {
      method: "POST",
      body: JSON.stringify({
        assignment_id: assignment.id,
        workout_id: workout.id,
        session_date: $("session-date").value || todayIso(),
        notes: $("session-note").value,
        exercises,
      }),
    });

    state.entries = new Map();
    storageSet(draftKey(), null);
    $("session-note").value = "";
    await loadDashboard();

    const level = levelFor(xpFromStats(state.stats));
    const newBadges = evaluateBadges(state.stats, state.assignments).filter(
      (badge) => badge.unlocked && !before.badges.has(badge.id),
    );
    celebrate({
      workout,
      earned,
      exercisesDone: doneItems.length,
      total: workout.exercises.length,
      levelUp: level.level > before.level,
      level,
      personalBests,
      newBadges,
    });
  } catch (error) {
    showToast(error.message, true);
    renderBoard();
  }
});

/* ---------- Celebration ---------- */

function launchConfetti() {
  if (reducedMotion) return;
  const colors = ["#4f8cff", "#6ee7b7", "#fcd34d", "#f472b6", "#a78bfa", "#fb923c"];
  $("confetti").innerHTML = Array.from({ length: 90 }, () => {
    const left = Math.random() * 100;
    const delay = Math.random() * 0.6;
    const duration = 2.2 + Math.random() * 1.6;
    const color = colors[Math.floor(Math.random() * colors.length)];
    return `<span style="left:${left}%;background:${color};animation-delay:${delay}s;animation-duration:${duration}s"></span>`;
  }).join("");
}

function celebrate({ workout, earned, exercisesDone, total, levelUp, level, personalBests, newBadges }) {
  const perfect = exercisesDone === total;
  $("celebration-card").innerHTML = `
    <div class="celebration-emoji" aria-hidden="true">${personalBests.length ? "🏆" : levelUp ? "🚀" : perfect ? "🏆" : "🎉"}</div>
    <h2 id="celebration-title">${personalBests.length ? "Congratulations on your new PR!" : levelUp ? `Level up! You're now level ${level.level}` : perfect ? "Perfect workout!" : "Workout complete!"}</h2>
    <p class="muted">${escapeHtml(workout.name)} · ${exercisesDone}/${total} exercises</p>
    <div class="xp-earned">+${earned} XP</div>
    <div class="xp-bar"><div class="xp-fill" style="width:${Math.round(level.progress * 100)}%"></div></div>
    <p class="muted small">Level ${level.level} · ${escapeHtml(level.title)} · ${level.toNext} XP to next level</p>
    ${
      personalBests.length
        ? `<div class="celebration-list"><strong>New personal bests</strong>${personalBests
            .map((pb) => `<span>💥 ${escapeHtml(pb.name)} — ${escapeHtml(formatWeight(pb.kg))}</span>`)
            .join("")}</div>`
        : ""
    }
    ${
      newBadges.length
        ? `<div class="celebration-list"><strong>Trophies unlocked</strong>${newBadges
            .map((badge) => `<span>${badge.icon} ${escapeHtml(badge.name)}</span>`)
            .join("")}</div>`
        : ""
    }
    <button type="button" class="done-btn" id="celebration-close">Keep it up!</button>`;

  $("celebration").hidden = false;
  launchConfetti();
  $("celebration-close").focus();
}

function celebrateBodyweightGoal(goalWeightKg) {
  $("celebration-card").innerHTML = `
    <div class="celebration-emoji" aria-hidden="true">🎯</div>
    <h2 id="celebration-title">Congratulations!</h2>
    <p class="muted">You reached your bodyweight goal of ${escapeHtml(formatWeight(goalWeightKg))}.</p>
    <button type="button" class="done-btn" id="celebration-close">Keep it up!</button>`;
  $("celebration").hidden = false;
  launchConfetti();
  $("celebration-close").focus();
}

function closeCelebration() {
  $("celebration").hidden = true;
  $("confetti").innerHTML = "";
}

$("celebration").addEventListener("click", (event) => {
  if (event.target.id === "celebration-close" || event.target.id === "celebration") {
    closeCelebration();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("celebration").hidden) closeCelebration();
});

/* ---------- Trophies, history, body stats ---------- */

function renderBadges() {
  const badges = evaluateBadges(state.stats, state.assignments);
  $("badge-count").textContent = `${badges.filter((badge) => badge.unlocked).length} of ${badges.length} unlocked`;
  $("badge-grid").innerHTML = badges
    .map(
      (badge) => `
        <div class="badge-card ${badge.unlocked ? "unlocked" : ""}">
          <span class="badge-icon" aria-hidden="true">${badge.icon}</span>
          <strong>${escapeHtml(badge.name)}</strong>
          <span class="muted small">${escapeHtml(badge.desc)}</span>
          ${
            badge.unlocked
              ? '<span class="badge-state">Unlocked</span>'
              : `<div class="mini-progress" role="progressbar" aria-valuenow="${badge.current}" aria-valuemax="${badge.goal}" aria-label="${escapeHtml(badge.name)} progress"><div style="width:${(badge.current / badge.goal) * 100}%"></div></div>
                 <span class="muted small">${badge.current.toLocaleString()} / ${badge.goal.toLocaleString()}</span>`
          }
        </div>`,
    )
    .join("");
}

function renderHistory() {
  $("history-count").textContent = state.sessions.length ? `${state.sessions.length} logged` : "";
  $("client-sessions").innerHTML = renderSessionCards(state.sessions);
}

/* ---------- Progress: body stats and personal records ---------- */

const progressTracker = mountProgressTracker($("client-progress-tracker"), {
  emptyBodyText: "Log your body weight below to start your chart.",
  emptyPrText: "Finish a workout with weights, or log a lift below, to start tracking your records.",
  onDeleteRecord: async (recordId) => {
    if (!window.confirm("Delete this logged lift?")) return;
    try {
      await apiRequest(`/client/prs/${encodeURIComponent(recordId)}`, { method: "DELETE" });
      showToast("Lift deleted");
      await loadDashboard();
    } catch (error) {
      showToast(error.message, true);
    }
  },
});

$("pr-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await apiRequest("/client/prs", {
      method: "POST",
      body: JSON.stringify({
        exercise_name: form.exercise_name.value.trim(),
        weight_kg: fromDisplayWeight(form.weight.value),
        reps: Number(form.reps.value),
        record_date: form.record_date.value,
        notes: form.notes.value.trim() || null,
      }),
    });
    form.reset();
    showToast("Lift saved to your records 💪");
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  } finally {
    button.disabled = false;
  }
});

function renderProgress() {
  progressTracker.update({ logs: state.logs, lifts: state.lifts });

  const latestLog = [...state.logs]
    .filter((log) => log.weight_kg !== null && log.weight_kg !== undefined && log.weight_kg !== "")
    .sort((a, b) => String(b.log_date).localeCompare(String(a.log_date)))[0];
  const currentWeight = $("current-weight-form").body_weight;
  currentWeight.value = latestLog ? toDisplayWeight(latestLog.weight_kg) : "";
  $("current-weight-form").goal_weight.value = state.client?.goal_weight_kg
    ? toDisplayWeight(state.client.goal_weight_kg)
    : "";
  $("bmi-weight").value = currentWeight.value;
  $("bmi-weight").dispatchEvent(new Event("input"));

  // Suggest exercises from the client's programs and earlier lifts.
  const exerciseNames = new Set([
    ...state.assignments.flatMap((assignment) =>
      assignment.workouts.flatMap((workout) => workout.exercises.map((item) => item.name)),
    ),
    ...state.lifts.map((lift) => lift.exercise_name),
  ]);
  $("pr-exercise-options").innerHTML = [...exerciseNames]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => `<option value="${escapeHtml(name)}"></option>`)
    .join("");
  const prDate = $("pr-form").record_date;
  prDate.max = todayIso();
  if (!prDate.value) prDate.value = todayIso();
}

$("current-weight-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const previousWeightKg = latestBodyweight()?.weight_kg;
  const currentWeightKg = form.body_weight.value
    ? fromDisplayWeight(form.body_weight.value)
    : previousWeightKg;
  const goalWeightKg = form.goal_weight.value
    ? fromDisplayWeight(form.goal_weight.value)
    : state.client?.goal_weight_kg;
  if (currentWeightKg === null || currentWeightKg === undefined || currentWeightKg === "") {
    showToast("Enter a bodyweight before saving your first entry", true);
    return;
  }
  if (goalWeightKg === null || goalWeightKg <= 0) {
    showToast("Enter a goal weight to continue", true);
    return;
  }
  try {
    await apiRequest("/client/progress", {
      method: "POST",
      body: JSON.stringify({
        log_date: todayIso(),
        weight_kg: currentWeightKg,
        goal_weight_kg: goalWeightKg,
        body_fat_pct: null,
        notes: "Current bodyweight update",
      }),
    });
    showToast("Current weight saved");
    await loadDashboard();
    if (reachedBodyweightGoal(previousWeightKg, currentWeightKg, goalWeightKg)) {
      celebrateBodyweightGoal(goalWeightKg);
    }
  } catch (error) {
    showToast(error.message, true);
  }
});

$("bmi-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const weight = fromDisplayWeight($("bmi-weight").value);
  const heightCm = Number($("bmi-height").value);
  if (!weight || !heightCm) {
    $("bmi-result").textContent = "Enter your weight and height to calculate BMI.";
    return;
  }
  const bmi = weight / ((heightCm / 100) ** 2);
  const category = bmi < 18.5 ? "Underweight" : bmi < 25 ? "Healthy range" : bmi < 30 ? "Overweight" : "Obesity range";
  $("bmi-result").innerHTML = `<strong>${bmi.toFixed(1)}</strong><span>${category}</span>`;
});

for (const input of [$("bmi-weight"), $("bmi-height")]) {
  input.addEventListener("input", () => {
    if ($("bmi-result").textContent) $("bmi-result").textContent = "";
  });
}

/* ---------- Units ---------- */

function renderUnitLabels() {
  document.querySelectorAll("[data-unit-label]").forEach((el) => {
    el.textContent = getWeightUnit();
  });
}

const renderUnitToggle = mountUnitToggle($("unit-toggle"), () => {
  renderUnitLabels();
  renderBoard();
  renderHistory();
  renderProgress();
  // Re-open an open dialog so its inputs show the new unit, keeping what was typed.
  if (dialog.open && state.openExerciseId) {
    const previousUnit = getWeightUnit() === "kg" ? "lb" : "kg";
    const entry = state.entries.get(state.openExerciseId) || { done: false, note: "", sets: [] };
    state.entries.set(state.openExerciseId, {
      ...entry,
      note: dialog.querySelector('[name="note"]').value,
      sets: mode === "advanced" ? readDialogSets(previousUnit) : entry.sets,
    });
    dialog.close();
    openExercise(state.openExerciseId);
  }
});

/* ---------- Trainer link ---------- */

let joinLookup = null; // trainer found for the code being typed

function renderTrainerLink() {
  const trainer = state.trainer;
  $("coach-line").innerHTML = trainer
    ? `<span class="muted small">Coach</span> <strong>${escapeHtml(trainer.name)}</strong> <button type="button" class="btn-link" id="change-trainer">Change</button>`
    : '<span class="muted small">No trainer yet</span>';

  const mustJoin = !trainer;
  if (mustJoin) $("trainer-join").hidden = false;
  $("join-title").textContent = mustJoin ? "Join your trainer" : "Switch trainer";
  $("join-sub").textContent = mustJoin
    ? "Enter the 6-character code your trainer gave you."
    : `You're training with ${trainer.name}. Enter another trainer's code to switch. Programs you already have stay with you.`;
  $("join-cancel").hidden = mustJoin;
}

$("coach-line").addEventListener("click", (event) => {
  if (event.target.id !== "change-trainer") return;
  $("trainer-join").hidden = false;
  $("join-code").focus();
  $("trainer-join").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
});

$("join-cancel").addEventListener("click", () => {
  $("trainer-join").hidden = true;
  $("join-form").reset();
  $("join-result").textContent = "";
  $("join-submit").disabled = true;
});

let joinTimer = null;
$("join-code").addEventListener("input", () => {
  clearTimeout(joinTimer);
  joinLookup = null;
  $("join-submit").disabled = true;
  const code = $("join-code").value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 6) {
    $("join-result").textContent = "";
    return;
  }
  joinTimer = setTimeout(async () => {
    $("join-result").textContent = "Checking code…";
    try {
      const response = await fetch(`/auth/trainer-code/${encodeURIComponent(code)}`);
      const result = await response.json().catch(() => ({}));
      if (code !== $("join-code").value.toUpperCase().replace(/[^A-Z0-9]/g, "")) return;
      if (response.ok) {
        joinLookup = result.data.trainer;
        $("join-result").textContent = `✓ ${joinLookup.name} (@${joinLookup.username})`;
        $("join-submit").disabled = false;
      } else {
        $("join-result").textContent = result.message || "No trainer found with that code";
      }
    } catch {
      $("join-result").textContent = "Couldn't check the code right now.";
    }
  }, 300);
});

$("join-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!joinLookup) return;
  if (state.trainer && !window.confirm(`Switch from ${state.trainer.name} to ${joinLookup.name}?`)) return;
  try {
    const result = await apiRequest("/client/trainer", {
      method: "POST",
      body: JSON.stringify({ trainer_code: $("join-code").value }),
    });
    $("join-form").reset();
    $("join-result").textContent = "";
    $("join-submit").disabled = true;
    $("trainer-join").hidden = true;
    showToast(`${result.message} 🎉`);
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  }
});

/* ---------- Startup ---------- */

async function loadDashboard() {
  const [{ data = {} }, prsResult] = await Promise.all([
    apiRequest("/client/dashboard"),
    apiRequest("/client/prs"),
  ]);
  state.assignments = data.assignments || [];
  state.sessions = data.sessions || [];
  state.logs = data.logs || [];
  state.lifts = prsResult.data?.lifts || [];
  state.stats = data.stats;
  state.trainer = data.trainer || null;
  state.client = data.client || null;

  if (data.client?.weight_unit && data.client.weight_unit !== getWeightUnit()) {
    setStoredWeightUnit(data.client.weight_unit);
    renderUnitToggle();
    renderUnitLabels();
  }

  if (!selectedAssignment()) {
    state.selectedAssignmentId = state.assignments.length === 1 ? state.assignments[0].id : null;
  }
  if (state.selectedWorkoutId && !selectedWorkout()) {
    state.selectedWorkoutId = null;
  }

  renderPlayer();
  renderTrainerLink();
  maybePromptPasswordChange(data.client);
  maybePromptBodyCheckin();
  renderPrograms();
  renderWorkouts();
  renderBoard();
  renderBadges();
  renderHistory();
  renderProgress();
}

/* ---------- Account (username & password) ---------- */

const accountDialog = $("account-dialog");
// Remembers a "Skip for now" until the browser tab closes, so the prompt
// returns on the next sign-in but doesn't nag within this one.
const skipKey = `trainerapp:skip-password:${user.id}`;

function openAccount({ firstLogin = false } = {}) {
  $("current-username").textContent = `@${user.username || ""}`;
  $("username-form").hidden = firstLogin;
  $("skip-password").hidden = !firstLogin;
  $("account-title").textContent = firstLogin ? "Welcome! Set your own password" : "Your account";
  $("account-sub").textContent = firstLogin
    ? "Your password was set for you by your trainer or an admin. Choose your own so only you know it."
    : "Change your username or password.";
  $("password-heading").textContent = firstLogin ? "Choose a new password" : "Password";
  $("password-form").reset();
  $("username-form").reset();
  accountDialog.showModal();
  (firstLogin ? $("password-form").current_password : $("username-form").username).focus();
}

function closeAccount() {
  accountDialog.close();
}

$("account-btn").addEventListener("click", () => openAccount());

accountDialog.addEventListener("click", (event) => {
  if (event.target === accountDialog) {
    closeAccount();
    return;
  }
  const action = event.target.closest("[data-account]")?.dataset.account;
  if (action === "close") closeAccount();
  if (action === "skip") {
    try {
      sessionStorage.setItem(skipKey, "1");
    } catch {
      // Private mode: the prompt may show again on reload, which is fine.
    }
    closeAccount();
  }
});

$("username-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const result = await apiRequest("/auth/username", {
      method: "PUT",
      body: JSON.stringify({ username: form.username.value.trim() }),
    });
    user.username = result.data.username;
    const stored = JSON.parse(localStorage.getItem("user") || "{}");
    localStorage.setItem("user", JSON.stringify({ ...stored, username: user.username }));
    $("current-username").textContent = `@${user.username}`;
    form.reset();
    showToast(`Username changed to @${user.username}`);
  } catch (error) {
    showToast(error.message, true);
  } finally {
    button.disabled = false;
  }
});

$("password-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.new_password.value !== form.confirm_password.value) {
    showToast("The new passwords don't match", true);
    form.confirm_password.focus();
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await apiRequest("/auth/password", {
      method: "PUT",
      body: JSON.stringify({
        current_password: form.current_password.value,
        new_password: form.new_password.value,
      }),
    });
    form.reset();
    closeAccount();
    try {
      sessionStorage.removeItem(skipKey);
    } catch {
      // ignore
    }
    showToast("Password updated 🔒");
  } catch (error) {
    showToast(error.message, true);
  } finally {
    button.disabled = false;
  }
});

function maybePromptPasswordChange(client) {
  let skipped = false;
  try {
    skipped = sessionStorage.getItem(skipKey) === "1";
  } catch {
    // ignore
  }
  if (client?.must_change_password && !skipped && !accountDialog.open) {
    openAccount({ firstLogin: true });
  }
}

const bodyCheckinDialog = $("body-checkin-dialog");
const bodyCheckinSkipKey = `trainerapp:skip-body-checkin:${user.id}`;
let checkinUnit = "lb";

function closeBodyCheckin() {
  if (bodyCheckinDialog.open) {
    bodyCheckinDialog.close();
  }
}

function currentMonthKey() {
  return todayIso().slice(0, 7);
}

function shouldPromptBodyCheckin() {
    const latestLog = [...state.logs]
      .filter((log) => log.weight_kg !== null && log.weight_kg !== undefined && log.weight_kg !== "")
      .sort((a, b) => String(b.log_date).localeCompare(String(a.log_date)))[0];
    if (!state.client?.goal_weight_kg || !latestLog) return true;
    return String(latestLog.log_date).slice(0, 7) !== currentMonthKey();
  }

function maybePromptBodyCheckin() {
    if (!bodyCheckinDialog || bodyCheckinDialog.open || $("account-dialog").open || !shouldPromptBodyCheckin()) return;
    let skipped = false;
    try {
      skipped = sessionStorage.getItem(bodyCheckinSkipKey) === currentMonthKey();
    } catch {
      // Continue without a session-level dismissal in private browsing.
    }
    if (skipped) return;

    const latestLog = [...state.logs]
      .filter((log) => log.weight_kg !== null && log.weight_kg !== undefined && log.weight_kg !== "")
      .sort((a, b) => String(b.log_date).localeCompare(String(a.log_date)))[0];
    const firstCheckin = !latestLog || !state.client?.goal_weight_kg;
    $("body-checkin-title").textContent = firstCheckin ? "Set your bodyweight goals" : "Monthly bodyweight check-in";
    $("body-checkin-subtitle").textContent = firstCheckin
      ? "Add your current bodyweight and goal weight so your progress can be tracked."
      : "Please enter your current bodyweight to keep your progress up to date.";
    const form = $("body-checkin-form");
    form.body_weight.value = latestLog ? displayCheckinWeight(latestLog.weight_kg) : "";
    form.goal_weight.value = state.client.goal_weight_kg ? displayCheckinWeight(state.client.goal_weight_kg) : "";
    bodyCheckinDialog.showModal();
    form.body_weight.focus();
}

function closeBodyCheckin() {
  bodyCheckinDialog.close();
}

function displayCheckinWeight(weightKg) {
  return checkinUnit === "lb" ? Math.round((Number(weightKg) / KG_PER_LB) * 10) / 10 : Number(weightKg);
}

function checkinWeightToKg(value) {
  const numericValue = Number(value);
  return checkinUnit === "lb" ? numericValue * KG_PER_LB : numericValue;
}

bodyCheckinDialog.addEventListener("click", (event) => {
  const action = event.target.closest("[data-body-checkin]")?.dataset.bodyCheckin;
  if (!action) return;
  event.preventDefault();
  if (action === "later") {
    try {
      sessionStorage.setItem(bodyCheckinSkipKey, currentMonthKey());
    } catch {
      // Continue without a session-level dismissal in private browsing.
    }
  }
  closeBodyCheckin();
});

bodyCheckinDialog.addEventListener("click", (event) => {
  const unit = event.target.closest("[data-checkin-unit]")?.dataset.checkinUnit;
  if (!unit || unit === checkinUnit) return;
  const form = $("body-checkin-form");
  const currentWeight = form.body_weight.value;
  const goalWeight = form.goal_weight.value;
  checkinUnit = unit;
  document.querySelectorAll("[data-checkin-unit]").forEach((button) => {
    const active = button.dataset.checkinUnit === checkinUnit;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  $("checkin-body-unit").textContent = unit;
  $("checkin-goal-unit").textContent = unit;
  form.body_weight.value = currentWeight ? displayCheckinWeight(checkinWeightToKg(currentWeight)) : "";
  form.goal_weight.value = goalWeight ? displayCheckinWeight(checkinWeightToKg(goalWeight)) : "";
});

$("body-checkin-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const previousWeightKg = latestBodyweight()?.weight_kg;
    const currentWeightKg = checkinWeightToKg(form.body_weight.value);
    const goalWeightKg = checkinWeightToKg(form.goal_weight.value);
    button.disabled = true;
    try {
      await apiRequest("/client/progress", {
        method: "POST",
        body: JSON.stringify({
          log_date: todayIso(),
          weight_kg: currentWeightKg,
          goal_weight_kg: goalWeightKg,
          body_fat_pct: null,
          notes: "Bodyweight check-in",
        }),
      });
      closeBodyCheckin();
      showToast("Bodyweight and goal saved");
      await loadDashboard();
      if (reachedBodyweightGoal(previousWeightKg, currentWeightKg, goalWeightKg)) {
        celebrateBodyweightGoal(goalWeightKg);
      }
    } catch (error) {
      showToast(error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  $("account-dialog").addEventListener("close", () => {
    window.setTimeout(maybePromptBodyCheckin, 0);
  });

$("sign-out-btn").addEventListener("click", () => {
  try {
    sessionStorage.removeItem(skipKey);
  } catch {
    // ignore
  }
  signOut();
});
renderUnitLabels();
renderModeToggle();
loadDashboard().catch((error) => showToast(error.message, true));
