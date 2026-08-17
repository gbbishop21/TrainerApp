const Assignment = require("../models/Assignment");
const ProgressLog = require("../models/ProgressLog");
const WorkoutProgramExercise = require("../models/WorkoutProgramExercise");

async function enrichAssignmentsWithExercises(assignments) {
  return Promise.all(
    assignments.map(async (assignment) => ({
      ...assignment,
      exercises: await WorkoutProgramExercise.listExercisesForProgram(
        assignment.workout_program_id,
      ),
    })),
  );
}

async function dashboard(req, res, next) {
  try {
    const assignments = await Assignment.listAssignmentsForClient(req.user.id);
    const detailedAssignments = await enrichAssignmentsWithExercises(assignments);
    const logs = await ProgressLog.listProgressLogsForClient(req.user.id);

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
        },
        assignments: detailedAssignments,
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
    const detailedAssignments = await enrichAssignmentsWithExercises(assignments);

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
    const { log_date, weight_kg, body_fat_pct, notes } = req.body;

    if (!log_date) {
      return res
        .status(400)
        .json({ success: false, message: "log_date is required" });
    }

    const log = await ProgressLog.createProgressLog({
      clientId: req.user.id,
      logDate: log_date,
      weightKg: weight_kg,
      bodyFatPct: body_fat_pct,
      notes,
    });

    return res
      .status(201)
      .json({ success: true, message: "Progress log created", data: { log } });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  dashboard,
  listAssignments,
  listProgress,
  createProgress,
};
