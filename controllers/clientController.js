const Assignment = require("../models/Assignment");
const ProgressLog = require("../models/ProgressLog");
const ProgramWorkout = require("../models/ProgramWorkout");
const WorkoutProgramExercise = require("../models/WorkoutProgramExercise");
const WorkoutSession = require("../models/WorkoutSession");
const User = require("../models/User");
const { checkProgressLog } = require("../utils/validation");
<<<<<<< Updated upstream

// Blank form fields arrive as "" or null; anything else must parse as a number.
function optionalNumber(value) {
  return value === undefined || value === null || value === "" ? null : Number(value);
}

function roundTo2(value) {
  return value === null ? null : Math.round(value * 100) / 100;
}
=======
>>>>>>> Stashed changes

async function enrichAssignmentsWithWorkouts(assignments) {
  return Promise.all(
    assignments.map(async (assignment) => ({
      ...assignment,
      workouts: await ProgramWorkout.listWorkoutsWithExercises(
        assignment.workout_program_id,
      ),
    })),
  );
}

async function currentTrainer(trainerId) {
  if (!trainerId) return null;
  const trainer = await User.findById(trainerId);
  return trainer && trainer.role === "trainer"
    ? { id: trainer.id, name: trainer.name, username: trainer.username }
    : null;
}

async function dashboard(req, res, next) {
  try {
    const assignments = await Assignment.listAssignmentsForClient(req.user.id);
    const detailedAssignments = await enrichAssignmentsWithWorkouts(assignments);
    const logs = await ProgressLog.listProgressLogsForClient(req.user.id);
    const [sessions, stats] = await Promise.all([
      WorkoutSession.listSessionsForClient(req.user.id),
      WorkoutSession.statsForClient(req.user.id),
    ]);

    return res.json({
      success: true,
      message: "Client dashboard loaded",
      data: {
        client: {
          id: req.user.id,
          username: req.user.username,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          weight_unit: req.user.weight_unit || "kg",
          goal_weight_kg: req.user.goal_weight_kg === null ? null : Number(req.user.goal_weight_kg),
          must_change_password: Boolean(req.user.must_change_password),
        },
        trainer: await currentTrainer(req.user.trainer_id),
        assignments: detailedAssignments,
        sessions,
        stats,
        logs,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function listAssignments(req, res, next) {
  try {
    const assignments = await Assignment.listAssignmentsForClient(req.user.id);
    const detailedAssignments = await enrichAssignmentsWithWorkouts(assignments);

    return res.json({ success: true, data: { assignments: detailedAssignments } });
  } catch (error) {
    next(error);
  }
}

async function listProgress(req, res, next) {
  try {
    const logs = await ProgressLog.listProgressLogsForClient(req.user.id);
    return res.json({ success: true, data: { logs } });
  } catch (error) {
    next(error);
  }
}

async function createProgress(req, res, next) {
  try {
<<<<<<< Updated upstream
    const entry = {
      logDate: req.body.log_date,
      weightKg: optionalNumber(req.body.weight_kg),
      bodyFatPct: optionalNumber(req.body.body_fat_pct),
      goalWeightKg: optionalNumber(req.body.goal_weight_kg),
      notes: req.body.notes ? String(req.body.notes).trim() : null,
    };
    const error = checkProgressLog(entry);
    if (error) {
      return res.status(400).json({ success: false, message: error });
=======
    const { log_date, weight_kg, body_fat_pct, notes, goal_weight_kg } = req.body;

    const weightKg = parseLoggedNumber(weight_kg);
    const bodyFatPct = parseLoggedNumber(body_fat_pct);
    const invalid = checkProgressLog({ logDate: String(log_date ?? "").trim(), weightKg, bodyFatPct });
    if (invalid) {
      return res.status(400).json({ success: false, message: invalid });
    }
    if (goal_weight_kg !== undefined && goal_weight_kg !== null && goal_weight_kg !== "") {
      const goalWeight = Number(goal_weight_kg);
      if (!Number.isFinite(goalWeight) || goalWeight <= 0 || goalWeight > 1000) {
        return res.status(400).json({ success: false, message: "Goal weight must be between 0 and 1000" });
      }
>>>>>>> Stashed changes
    }

    // Values arrive converted from lb, so round to the column's two decimals.
    const log = await ProgressLog.createProgressLog({
      clientId: req.user.id,
<<<<<<< Updated upstream
      logDate: entry.logDate,
      weightKg: roundTo2(entry.weightKg),
      bodyFatPct: roundTo2(entry.bodyFatPct),
      notes: entry.notes,
=======
      logDate: String(log_date).trim(),
      weightKg,
      bodyFatPct,
      notes,
>>>>>>> Stashed changes
    });
    if (entry.goalWeightKg !== null) {
      await User.updateGoalWeight(req.user.id, roundTo2(entry.goalWeightKg));
    }

    return res
      .status(201)
      .json({ success: true, message: "Progress log created", data: { log } });
  } catch (error) {
    next(error);
  }
}

async function listSessions(req, res, next) {
  try {
    const sessions = await WorkoutSession.listSessionsForClient(req.user.id);
    return res.json({ success: true, data: { sessions } });
  } catch (error) {
    next(error);
  }
}

function parseLoggedNumber(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : NaN;
}

const MAX_NOTE_LENGTH = 2000;

// Older clients sent a flat `sets` list; group it into the exercise shape.
function exercisesFromBody(body) {
  if (Array.isArray(body.exercises)) {
    return body.exercises;
  }
  const grouped = new Map();
  for (const set of Array.isArray(body.sets) ? body.sets : []) {
    const id = Number(set.program_exercise_id);
    if (!grouped.has(id)) grouped.set(id, { program_exercise_id: id, sets: [] });
    grouped.get(id).sets.push(set);
  }
  return [...grouped.values()];
}

async function createSession(req, res, next) {
  try {
    const { assignment_id, workout_id } = req.body;
    const sessionDate =
      req.body.session_date || new Date().toISOString().slice(0, 10);

    if (!assignment_id || !workout_id) {
      return res.status(400).json({
        success: false,
        message: "assignment_id and workout_id are required",
      });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
      return res
        .status(400)
        .json({ success: false, message: "session_date must be YYYY-MM-DD" });
    }

    const assignment = await Assignment.findAssignmentForClient(
      assignment_id,
      req.user.id,
    );
    if (!assignment) {
      return res
        .status(404)
        .json({ success: false, message: "Assignment not found" });
    }

    const workout = await ProgramWorkout.findWorkoutInProgram(
      workout_id,
      assignment.workout_program_id,
    );
    if (!workout) {
      return res
        .status(404)
        .json({ success: false, message: "Workout not found in this program" });
    }

    const programExercises = new Map(
      (await WorkoutProgramExercise.listExercisesForWorkout(workout.id)).map(
        (item) => [item.id, item],
      ),
    );

    const exercises = [];
    const seen = new Set();
    for (const entry of exercisesFromBody(req.body)) {
      const programExercise = programExercises.get(
        Number(entry.program_exercise_id),
      );
      if (!programExercise) {
        return res.status(400).json({
          success: false,
          message: "Logged exercises must belong to the selected workout",
        });
      }
      if (seen.has(programExercise.id)) {
        return res.status(400).json({
          success: false,
          message: "Each exercise can only be logged once per workout",
        });
      }
      seen.add(programExercise.id);

      const sets = [];
      for (const set of Array.isArray(entry.sets) ? entry.sets : []) {
        const weightKg = parseLoggedNumber(set.weight_kg);
        const reps = parseLoggedNumber(set.reps);
        if (Number.isNaN(weightKg) || Number.isNaN(reps)) {
          return res.status(400).json({
            success: false,
            message: "Weight and reps must be positive numbers",
          });
        }
        // Sets left blank were not attempted.
        if (weightKg === null && reps === null) {
          continue;
        }
        sets.push({
          setNumber: Number(set.set_number) || sets.length + 1,
          reps: reps === null ? null : Math.round(reps),
          weightKg,
        });
      }

      const note = String(entry.note ?? "").trim().slice(0, MAX_NOTE_LENGTH) || null;
      exercises.push({
        programExerciseId: programExercise.id,
        exerciseName: programExercise.name,
        targetSets: programExercise.sets,
        targetReps: programExercise.reps,
        targetWeightKg: programExercise.target_weight_kg,
        note,
        sets,
      });
    }

    if (exercises.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Complete at least one exercise before saving",
      });
    }

    const session = await WorkoutSession.createSession({
      clientId: req.user.id,
      assignmentId: assignment.id,
      workoutId: workout.id,
      workoutName: workout.name,
      sessionDate,
      notes: String(req.body.notes ?? "").trim().slice(0, MAX_NOTE_LENGTH) || null,
      exercises,
    });

    return res
      .status(201)
      .json({ success: true, message: "Workout logged", data: { session } });
  } catch (error) {
    next(error);
  }
}

async function stats(req, res, next) {
  try {
    const data = await WorkoutSession.statsForClient(req.user.id);
    return res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

// A signed-in client joins (or switches to) a trainer using the trainer's code.
async function joinTrainer(req, res, next) {
  try {
    const trainer = await User.findTrainerByCode(req.body.trainer_code);
    if (!trainer) {
      return res
        .status(404)
        .json({ success: false, message: "No trainer found with that code. Check it with your trainer" });
    }
    if (Number(trainer.id) === Number(req.user.trainer_id)) {
      return res
        .status(400)
        .json({ success: false, message: `You're already training with ${trainer.name}` });
    }

    await User.updateUserById(req.user.id, { trainer_id: trainer.id });
    return res.json({
      success: true,
      message: `You're now training with ${trainer.name}`,
      data: { trainer: { id: trainer.id, name: trainer.name, username: trainer.username } },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  dashboard,
  joinTrainer,
  listAssignments,
  listProgress,
  createProgress,
  listSessions,
  createSession,
  stats,
};
