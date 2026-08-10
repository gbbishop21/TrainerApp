const Assignment = require("../models/Assignment");
const ProgressLog = require("../models/ProgressLog");

async function dashboard(req, res, next) {
  try {
    const assignments = await Assignment.listAssignmentsForTrainer(req.user.id);
    const logs = await ProgressLog.listProgressLogsForClient(req.user.id);

    return res.json({
      success: true,
      message: "Client dashboard loaded",
      data: {
        client: {
          id: req.user.id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
        },
        assignments: assignments.filter(
          (assignment) => assignment.client_id === req.user.id,
        ),
        logs,
      },
    });
  } catch (error) {
    next(error);
  }
}

async function listAssignments(req, res, next) {
  try {
    const assignments = await Assignment.listAssignmentsForTrainer(req.user.id);
    const visibleAssignments = assignments.filter(
      (assignment) => assignment.client_id === req.user.id,
    );

    return res.json({
      success: true,
      data: { assignments: visibleAssignments },
    });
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
