// Admin panel API. Admins manage user accounts in full; training content
// (programs, assignments, exercises, logged sessions) is created by trainers and
// clients, so admins can only view it, change its status, or delete it.
const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const User = require("../models/User");
const Client = require("../models/Client");
const WorkoutProgram = require("../models/WorkoutProgram");
const ProgramWorkout = require("../models/ProgramWorkout");
const Exercise = require("../models/Exercise");
const Assignment = require("../models/Assignment");
const ProgressLog = require("../models/ProgressLog");
const WorkoutSession = require("../models/WorkoutSession");
const Analytics = require("../models/Analytics");
const { hashPassword } = require("../utils/password");
const { formatTrainerCode } = require("../utils/trainerCode");

const router = express.Router();
router.use(authenticate, requireRole("admin"));

const ROLES = ["client", "trainer", "admin"];
const ASSIGNMENT_STATUSES = ["assigned", "in_progress", "completed", "paused"];
const MIN_PASSWORD_LENGTH = 8;

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

// Wraps a handler so thrown errors reach the error middleware, and duplicate
// email/username errors come back as 409 instead of 500.
function handle(fn) {
  return async (req, res, next) => {
    try {
      await fn(req, res);
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") {
        return fail(res, 409, error.message || "Email or username already exists");
      }
      next(error);
    }
  };
}

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    trainer_code: formatTrainerCode(user.trainer_code),
    name: user.name,
    email: user.email,
    role: user.role,
    trainer_id: user.trainer_id ?? null,
    is_active: Boolean(user.is_active),
    created_at: user.created_at,
  };
}

function parseDays(value) {
  const days = Number(value);
  return [7, 30, 90, 365].includes(days) ? days : 30;
}

// Clients may only be linked to an existing trainer account.
async function resolveTrainerId(role, trainerId) {
  if (role !== "client" || trainerId === null || trainerId === undefined || trainerId === "") {
    return { trainerId: null };
  }
  const trainer = await User.findById(trainerId);
  if (!trainer || trainer.role !== "trainer") {
    return { error: "Selected trainer does not exist" };
  }
  return { trainerId: trainer.id };
}

async function countClients(trainerId) {
  const clients = await Client.listClientsForTrainer(trainerId, { limit: 1 });
  return clients.length;
}

/* ---------- Overview & analytics ---------- */

router.get(
  "/dashboard",
  handle(async (req, res) => {
    const summary = await Analytics.overview({ days: 30 });
    res.json({ success: true, data: { summary } });
  }),
);

router.get(
  "/analytics",
  handle(async (req, res) => {
    const days = parseDays(req.query.days);
    const [summary, weekly, topWorkouts, topExercises, trainers, clients, exerciseNames] =
      await Promise.all([
        Analytics.overview({ days }),
        Analytics.weeklyTrend({ weeks: 12 }),
        Analytics.topWorkouts({ days }),
        Analytics.topExercises({ days }),
        Analytics.trainerActivity({ days }),
        Analytics.clientActivity({ days }),
        Analytics.weightedExerciseNames(),
      ]);

    res.json({
      success: true,
      data: { days, summary, weekly, topWorkouts, topExercises, trainers, clients, exerciseNames },
    });
  }),
);

router.get(
  "/analytics/strength",
  handle(async (req, res) => {
    const exerciseName = String(req.query.exercise || "").trim();
    if (!exerciseName) {
      return fail(res, 400, "exercise is required");
    }
    const points = await Analytics.strengthTrend({
      exerciseName,
      clientId: req.query.client_id || null,
    });
    res.json({ success: true, data: { exercise: exerciseName, points } });
  }),
);

/* ---------- Users ---------- */

router.get(
  "/users",
  handle(async (req, res) => {
    const role = ROLES.includes(req.query.role) ? req.query.role : null;
    const users = await User.listUsersWithStats({
      search: req.query.search || "",
      role,
    });
    res.json({ success: true, data: { users } });
  }),
);

router.post(
  "/users",
  handle(async (req, res) => {
    const { name, username, email, password, role = "client", trainer_id } = req.body;

    if (!name || !email || !password) {
      return fail(res, 400, "Name, email, and password are required");
    }
    if (!ROLES.includes(role)) {
      return fail(res, 400, "Role must be client, trainer, or admin");
    }
    if (role === "trainer" && !String(username || "").trim()) {
      return fail(res, 400, "Trainers need a username so clients can join them");
    }
    if (String(password).length < MIN_PASSWORD_LENGTH) {
      return fail(res, 400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const trainer = await resolveTrainerId(role, trainer_id);
    if (trainer.error) {
      return fail(res, 400, trainer.error);
    }

    const created = await User.createUser({
      name: String(name).trim(),
      username,
      email,
      password: hashPassword(password),
      role,
      trainerId: trainer.trainerId,
      isAdmin: role === "admin",
      isActive: req.body.is_active !== false,
      mustChangePassword: role === "client",
    });

    res.status(201).json({ success: true, message: "User created", data: { user: publicUser(created) } });
  }),
);

router.get(
  "/users/:id",
  handle(async (req, res) => {
    const user = await User.findById(req.params.id);
    if (!user) {
      return fail(res, 404, "User not found");
    }

    const detail = { user: publicUser(user) };

    if (user.role === "client") {
      const [trainer, assignments, sessions, bodyLogs] = await Promise.all([
        user.trainer_id ? User.findById(user.trainer_id) : null,
        Assignment.listAssignmentsForClient(user.id),
        WorkoutSession.listSessionsForClient(user.id, { limit: 20 }),
        ProgressLog.listProgressLogsForClient(user.id),
      ]);
      Object.assign(detail, {
        trainer: trainer ? publicUser(trainer) : null,
        assignments,
        sessions,
        bodyLogs,
      });
    } else if (user.role === "trainer") {
      const [clients, programs, sessions] = await Promise.all([
        Client.listClientsForTrainer(user.id, { limit: 500 }),
        WorkoutProgram.listProgramsForTrainer(user.id, { limit: 500 }),
        WorkoutSession.listSessionsForTrainer(user.id, { limit: 20 }),
      ]);
      Object.assign(detail, { clients, programs, sessions });
    }

    res.json({ success: true, data: detail });
  }),
);

router.put(
  "/users/:id",
  handle(async (req, res) => {
    const existing = await User.findById(req.params.id);
    if (!existing) {
      return fail(res, 404, "User not found");
    }

    const isSelf = Number(existing.id) === Number(req.user.id);
    const role = req.body.role ?? existing.role;
    const isActive = req.body.is_active ?? Boolean(existing.is_active);

    if (!ROLES.includes(role)) {
      return fail(res, 400, "Role must be client, trainer, or admin");
    }
    if (isSelf && (role !== existing.role || !isActive)) {
      return fail(res, 400, "You can't change your own role or deactivate your own account");
    }
    if (existing.role === "trainer" && role !== "trainer" && (await countClients(existing.id))) {
      return fail(res, 409, "Reassign this trainer's clients before changing their role");
    }
    if (role === "trainer" && !String(req.body.username ?? existing.username ?? "").trim()) {
      return fail(res, 400, "Trainers need a username");
    }

    if (req.body.email) {
      const owner = await User.findByEmail(String(req.body.email).trim().toLowerCase());
      if (owner && Number(owner.id) !== Number(existing.id)) {
        return fail(res, 409, "Another account already uses that email");
      }
    }

    const trainer = await resolveTrainerId(
      role,
      req.body.trainer_id !== undefined ? req.body.trainer_id : existing.trainer_id,
    );
    if (trainer.error) {
      return fail(res, 400, trainer.error);
    }
    if (trainer.trainerId && Number(trainer.trainerId) === Number(existing.id)) {
      return fail(res, 400, "A user can't be their own trainer");
    }

    await User.updateUserById(existing.id, {
      name: req.body.name ? String(req.body.name).trim() : undefined,
      username: req.body.username || undefined,
      email: req.body.email ? String(req.body.email).trim().toLowerCase() : undefined,
      role,
      trainer_id: trainer.trainerId,
      is_admin: role === "admin",
      is_active: Boolean(isActive),
    });
    if (role === "trainer") {
      await User.ensureTrainerCode(existing.id);
    }

    res.json({ success: true, message: "User updated" });
  }),
);

router.put(
  "/users/:id/password",
  handle(async (req, res) => {
    const password = String(req.body.password || "");
    if (password.length < MIN_PASSWORD_LENGTH) {
      return fail(res, 400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const target = await User.findById(req.params.id);
    // A client whose password an admin set is offered to choose their own.
    const changed = await User.updatePasswordById(req.params.id, hashPassword(password), {
      mustChange: target?.role === "client",
    });
    if (!changed) {
      return fail(res, 404, "User not found");
    }
    res.json({ success: true, message: "Password reset" });
  }),
);

router.delete(
  "/users/:id",
  handle(async (req, res) => {
    const existing = await User.findById(req.params.id);
    if (!existing) {
      return fail(res, 404, "User not found");
    }
    if (Number(existing.id) === Number(req.user.id)) {
      return fail(res, 400, "You can't delete your own account");
    }
    if (existing.role === "trainer" && (await countClients(existing.id))) {
      return fail(res, 409, "Reassign this trainer's clients before deleting them");
    }

    await User.deleteUserById(existing.id);
    res.json({ success: true, message: "User deleted" });
  }),
);

/* ---------- Programs (view, activate/deactivate, transfer, delete) ---------- */

router.get(
  "/programs",
  handle(async (req, res) => {
    const programs = await WorkoutProgram.listProgramsForAdmin({ search: req.query.search || "" });
    res.json({ success: true, data: { programs } });
  }),
);

router.get(
  "/programs/:id",
  handle(async (req, res) => {
    const program = await WorkoutProgram.findProgramById(req.params.id);
    if (!program) {
      return fail(res, 404, "Program not found");
    }
    const [workouts, assignments] = await Promise.all([
      ProgramWorkout.listWorkoutsWithExercises(program.id),
      Assignment.listAssignmentsForAdmin(),
    ]);
    res.json({
      success: true,
      data: {
        program,
        workouts,
        assignments: assignments.filter((item) => item.workout_program_id === program.id),
      },
    });
  }),
);

router.put(
  "/programs/:id",
  handle(async (req, res) => {
    const updates = {};
    if (req.body.is_active !== undefined) {
      updates.is_active = Boolean(req.body.is_active);
    }
    if (req.body.trainer_id !== undefined) {
      const trainer = await User.findById(req.body.trainer_id);
      if (!trainer || trainer.role !== "trainer") {
        return fail(res, 400, "Programs can only be transferred to a trainer");
      }
      updates.trainer_id = trainer.id;
    }
    if (!Object.keys(updates).length) {
      return fail(res, 400, "Nothing to update");
    }

    const updated = await WorkoutProgram.updateProgramByAdmin(req.params.id, updates);
    if (!updated) {
      return fail(res, 404, "Program not found");
    }
    res.json({ success: true, message: "Program updated" });
  }),
);

router.delete(
  "/programs/:id",
  handle(async (req, res) => {
    const deleted = await WorkoutProgram.deleteProgramByAdmin(req.params.id);
    if (!deleted) {
      return fail(res, 404, "Program not found");
    }
    res.json({ success: true, message: "Program deleted" });
  }),
);

/* ---------- Assignments (view, change status/due date, delete) ---------- */

router.get(
  "/assignments",
  handle(async (req, res) => {
    const assignments = await Assignment.listAssignmentsForAdmin();
    res.json({ success: true, data: { assignments } });
  }),
);

router.put(
  "/assignments/:id",
  handle(async (req, res) => {
    const updates = {};
    if (req.body.status !== undefined) {
      if (!ASSIGNMENT_STATUSES.includes(req.body.status)) {
        return fail(res, 400, "Invalid status");
      }
      updates.status = req.body.status;
    }
    if (req.body.due_date !== undefined) {
      updates.due_date = req.body.due_date || null;
    }
    if (!Object.keys(updates).length) {
      return fail(res, 400, "Nothing to update");
    }

    const updated = await Assignment.updateAssignmentByAdmin(req.params.id, updates);
    if (!updated) {
      return fail(res, 404, "Assignment not found");
    }
    res.json({ success: true, message: "Assignment updated" });
  }),
);

router.delete(
  "/assignments/:id",
  handle(async (req, res) => {
    const deleted = await Assignment.deleteAssignmentByAdmin(req.params.id);
    if (!deleted) {
      return fail(res, 404, "Assignment not found");
    }
    res.json({ success: true, message: "Assignment deleted" });
  }),
);

/* ---------- Exercises (view, delete) ---------- */

router.get(
  "/exercises",
  handle(async (req, res) => {
    const exercises = await Exercise.listExercisesForAdmin({ search: req.query.search || "" });
    res.json({ success: true, data: { exercises } });
  }),
);

router.delete(
  "/exercises/:id",
  handle(async (req, res) => {
    const deleted = await Exercise.deleteExerciseByAdmin(req.params.id);
    if (!deleted) {
      return fail(res, 404, "Exercise not found");
    }
    res.json({ success: true, message: "Exercise deleted" });
  }),
);

/* ---------- Logged sessions (view, delete) ---------- */

router.get(
  "/sessions",
  handle(async (req, res) => {
    const sessions = await WorkoutSession.listSessionsForAdmin({
      clientId: req.query.client_id || null,
      trainerId: req.query.trainer_id || null,
      limit: Math.min(Number(req.query.limit) || 100, 500),
    });
    res.json({ success: true, data: { sessions } });
  }),
);

router.delete(
  "/sessions/:id",
  handle(async (req, res) => {
    const deleted = await WorkoutSession.deleteSession(req.params.id);
    if (!deleted) {
      return fail(res, 404, "Session not found");
    }
    res.json({ success: true, message: "Session deleted" });
  }),
);

module.exports = router;
