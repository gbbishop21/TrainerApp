// Game rules for the client dashboard: XP, levels, streaks, and badges.
// Everything is derived from the client's logged history (GET /client/stats),
// so nothing here needs storing and the rules can be tuned freely.

const XP_RULES = {
  workout: 50, // finishing a workout
  exercise: 10, // each exercise marked done
  set: 2, // each set logged with weight or reps (advanced mode)
  note: 5, // each exercise note left for the trainer
};

const LEVEL_TITLES = [
  "Rookie",
  "Starter",
  "Grinder",
  "Contender",
  "Athlete",
  "Warrior",
  "Beast",
  "Champion",
  "Titan",
  "Legend",
];

function xpFromStats(stats) {
  return (
    stats.sessions * XP_RULES.workout +
    stats.exercises * XP_RULES.exercise +
    stats.sets * XP_RULES.set +
    stats.notes * XP_RULES.note
  );
}

// XP needed to reach `level`: 0, 100, 300, 600, 1000, 1500, ...
function xpForLevel(level) {
  return 50 * level * (level - 1);
}

function levelFor(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level += 1;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return {
    level,
    title: LEVEL_TITLES[Math.min(level, LEVEL_TITLES.length) - 1],
    xp,
    intoLevel: xp - floor,
    levelSize: next - floor,
    toNext: next - xp,
    progress: (xp - floor) / (next - floor),
  };
}

// Local YYYY-MM-DD (toISOString would shift the day for timezones east of UTC).
function localIso(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function mondayOf(isoDate) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return localIso(date);
}

// Consecutive weeks (Mon–Sun) with at least one workout. A streak stays alive
// through the current week until it ends, so it counts back from last week if
// nothing has been logged yet this week.
function weekStreak(dates) {
  const weeks = new Set(dates.map(mondayOf));
  const cursor = new Date(`${mondayOf(todayIso())}T00:00:00`);
  if (!weeks.has(localIso(cursor))) {
    cursor.setDate(cursor.getDate() - 7);
  }
  let streak = 0;
  while (weeks.has(localIso(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

function workoutsThisWeek(dates) {
  const thisWeek = mondayOf(todayIso());
  return dates.filter((date) => mondayOf(date) === thisWeek).length;
}

// A program counts as explored once every one of its workouts has been done.
function programsCompleted(stats, assignments) {
  const done = new Set(stats.workouts.map((item) => item.workout_id));
  return assignments.filter(
    (assignment) =>
      assignment.workouts.length > 0 &&
      assignment.workouts.every((workout) => done.has(workout.id)),
  ).length;
}

// Each badge reports progress as [current, goal].
const BADGES = [
  { id: "first", icon: "🌱", name: "First Rep", desc: "Finish your first workout", progress: (s) => [s.sessions, 1] },
  { id: "five", icon: "💪", name: "Warming Up", desc: "Finish 5 workouts", progress: (s) => [s.sessions, 5] },
  { id: "ten", icon: "🏅", name: "Committed", desc: "Finish 10 workouts", progress: (s) => [s.sessions, 10] },
  { id: "twentyfive", icon: "🏆", name: "Iron Regular", desc: "Finish 25 workouts", progress: (s) => [s.sessions, 25] },
  { id: "streak3", icon: "🔥", name: "On Fire", desc: "Train 3 weeks in a row", progress: (s, ctx) => [ctx.streak, 3] },
  { id: "streak8", icon: "☄️", name: "Unstoppable", desc: "Train 8 weeks in a row", progress: (s, ctx) => [ctx.streak, 8] },
  { id: "notes", icon: "📝", name: "Storyteller", desc: "Leave 10 exercise notes for your trainer", progress: (s) => [s.notes, 10] },
  { id: "target", icon: "🎯", name: "Bullseye", desc: "Lift your target weight on a set", progress: (s) => [s.sets_on_target, 1] },
  { id: "tonne", icon: "🏋️", name: "Ton Lifter", desc: "Lift 1,000 kg (2,205 lb) in total", progress: (s) => [Math.round(s.volume_kg), 1000] },
  { id: "explorer", icon: "🗺️", name: "Explorer", desc: "Complete every workout in a program", progress: (s, ctx) => [ctx.programsCompleted, 1] },
];

function evaluateBadges(stats, assignments) {
  const ctx = {
    streak: weekStreak(stats.dates),
    programsCompleted: programsCompleted(stats, assignments),
  };
  return BADGES.map((badge) => {
    const [current, goal] = badge.progress(stats, ctx);
    return { ...badge, current: Math.min(current, goal), goal, unlocked: current >= goal };
  });
}

// XP a workout in progress will earn when finished.
function sessionXp(entries) {
  const done = entries.filter((entry) => entry.done);
  if (!done.length) return 0;
  const sets = done.reduce((sum, entry) => sum + (entry.sets || []).filter((set) => set.weight_kg !== "" || set.reps !== "").length, 0);
  const notes = done.filter((entry) => entry.note?.trim()).length;
  return XP_RULES.workout + done.length * XP_RULES.exercise + sets * XP_RULES.set + notes * XP_RULES.note;
}
