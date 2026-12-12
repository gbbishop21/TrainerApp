const Client = require("../models/Client");
const PersonalRecord = require("../models/PersonalRecord");
const ProgressLog = require("../models/ProgressLog");
const { checkPersonalRecord } = require("../utils/validation");

// PRs are calculated from weighted sets logged in completed workout sessions.
async function liftsForClient(clientId) {
  const sessionSets = await PersonalRecord.listSessionLiftsForClient(clientId);
  const lifts = sessionSets
    .map((set) => ({ ...set, source: "session" }))
    .map((lift) => ({ ...lift, reps: Number(lift.reps), weight_kg: Number(lift.weight_kg) }));
  return lifts.sort((a, b) => a.date.localeCompare(b.date));
}

async function clientLifts(req, res, next) {
  try {
    const lifts = await liftsForClient(req.user.id);
    return res.json({ success: true, data: { lifts } });
  } catch (error) {
    next(error);
  }
}

async function createPersonalRecord(req, res, next) {
  try {
    const record = {
      exerciseName: String(req.body.exercise_name || "").trim(),
      reps: Number(req.body.reps),
      weightKg: Number(req.body.weight_kg),
      recordDate: req.body.record_date,
      notes: req.body.notes ? String(req.body.notes).trim() : null,
    };
    const error = checkPersonalRecord(record);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    const created = await PersonalRecord.create({ clientId: req.user.id, ...record });
    return res.status(201).json({ success: true, message: "PR logged", data: { record: created } });
  } catch (error) {
    next(error);
  }
}

async function deletePersonalRecord(req, res, next) {
  try {
    const deleted = await PersonalRecord.deleteForClient(req.params.id, req.user.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Record not found" });
    }
    return res.json({ success: true, message: "Record deleted" });
  } catch (error) {
    next(error);
  }
}

// Body stats and lifts for one of the trainer's own clients.
async function trainerClientProgress(req, res, next) {
  try {
    const client = await Client.findClientByIdForTrainer(req.params.id, req.user.id);
    if (!client) {
      return res.status(404).json({ success: false, message: "Client not found" });
    }

    const [logs, lifts] = await Promise.all([
      ProgressLog.listProgressLogsForClient(client.id),
      liftsForClient(client.id),
    ]);
    return res.json({
      success: true,
      data: { client: { id: client.id, name: client.name, username: client.username }, logs, lifts },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  clientLifts,
  createPersonalRecord,
  deletePersonalRecord,
  trainerClientProgress,
};
