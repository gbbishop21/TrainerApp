const WorkoutProgram = require("../models/WorkoutProgram");
const WorkoutProgramExercise = require("../models/WorkoutProgramExercise");
const Assignment = require("../models/Assignment");

async function listPrograms(req, res, next) {
  try {
    const search = req.query.search || "";
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;

    const programs = await WorkoutProgram.listProgramsForTrainer(req.user.id, {
      search,
      limit,
      offset,
    });

    return res.json({ success: true, data: { programs } });
  } catch (error) {
    next(error);
  }
}

async function createProgram(req, res, next) {
  try {
    const { title, description, is_active } = req.body;

    if (!title) {
      return res
        .status(400)
        .json({ success: false, message: "Program title is required" });
    }

    const program = await WorkoutProgram.createProgram({
      trainerId: req.user.id,
      title,
      description,
      isActive: is_active,
    });

    return res
      .status(201)
      .json({
        success: true,
        message: "Workout program created",
        data: { program },
      });
  } catch (error) {
    next(error);
  }
}

async function getProgram(req, res, next) {
  try {
    const program = await WorkoutProgram.findProgramByIdForTrainer(
      req.params.id,
      req.user.id,
    );

    if (!program) {
      return res
        .status(404)
        .json({ success: false, message: "Workout program not found" });
    }

    const exercises = await WorkoutProgramExercise.listExercisesForProgram(
      program.id,
    );

    return res.json({ success: true, data: { program, exercises } });
  } catch (error) {
    next(error);
  }
}

async function updateProgram(req, res, next) {
  try {
    const updated = await WorkoutProgram.updateProgramByIdForTrainer(
      req.params.id,
      req.user.id,
      req.body,
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Workout program not found" });
    }

    return res.json({ success: true, message: "Workout program updated" });
  } catch (error) {
    next(error);
  }
}

async function deleteProgram(req, res, next) {
  try {
    const deleted = await WorkoutProgram.deleteProgramByIdForTrainer(
      req.params.id,
      req.user.id,
    );

    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Workout program not found" });
    }

    return res.json({ success: true, message: "Workout program deleted" });
  } catch (error) {
    next(error);
  }
}

async function addExerciseToProgram(req, res, next) {
  try {
    const {
      exercise_id,
      order_index,
      sets,
      reps,
      duration_minutes,
      rest_seconds,
      notes,
    } = req.body;

    if (!exercise_id) {
      return res
        .status(400)
        .json({ success: false, message: "exercise_id is required" });
    }

    const program = await WorkoutProgram.findProgramByIdForTrainer(
      req.params.id,
      req.user.id,
    );
    if (!program) {
      return res
        .status(404)
        .json({ success: false, message: "Workout program not found" });
    }

    const item = await WorkoutProgramExercise.addExerciseToProgram({
      workoutProgramId: program.id,
      exerciseId: exercise_id,
      orderIndex: order_index,
      sets,
      reps,
      durationMinutes: duration_minutes,
      restSeconds: rest_seconds,
      notes,
    });

    return res
      .status(201)
      .json({
        success: true,
        message: "Exercise added to program",
        data: { item },
      });
  } catch (error) {
    next(error);
  }
}

async function assignProgram(req, res, next) {
  try {
    const { client_id, due_date, status, notes } = req.body;

    if (!client_id) {
      return res
        .status(400)
        .json({ success: false, message: "client_id is required" });
    }

    const program = await WorkoutProgram.findProgramByIdForTrainer(
      req.params.id,
      req.user.id,
    );
    if (!program) {
      return res
        .status(404)
        .json({ success: false, message: "Workout program not found" });
    }

    const assignment = await Assignment.assignProgramToClient({
      clientId: client_id,
      workoutProgramId: program.id,
      assignedBy: req.user.id,
      dueDate: due_date,
      status,
      notes,
    });

    return res
      .status(201)
      .json({
        success: true,
        message: "Program assigned to client",
        data: { assignment },
      });
  } catch (error) {
    next(error);
  }
}

async function listAssignments(req, res, next) {
  try {
    const assignments = await Assignment.listAssignmentsForTrainer(req.user.id);
    return res.json({ success: true, data: { assignments } });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listPrograms,
  createProgram,
  getProgram,
  updateProgram,
  deleteProgram,
  addExerciseToProgram,
  assignProgram,
  listAssignments,
};
