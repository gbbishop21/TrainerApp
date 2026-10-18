const WorkoutProgram = require("../models/WorkoutProgram");
const WorkoutProgramExercise = require("../models/WorkoutProgramExercise");
const ProgramWorkout = require("../models/ProgramWorkout");
const Assignment = require("../models/Assignment");
const Client = require("../models/Client");
const Exercise = require("../models/Exercise");
const ProgramShare = require("../models/ProgramShare");
const User = require("../models/User");

function parseOptionalNumber(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : NaN;
}

async function findOwnedProgram(req, res) {
  const program = await WorkoutProgram.findProgramByIdForTrainer(
    req.params.id,
    req.user.id,
  );
  if (!program) {
    res
      .status(404)
      .json({ success: false, message: "Workout program not found" });
  }
  return program;
}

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

    const workouts = await ProgramWorkout.listWorkoutsWithExercises(program.id);

    return res.json({ success: true, data: { program, workouts } });
  } catch (error) {
    next(error);
  }
}

async function updateProgram(req, res, next) {
  try {
    const updates = { ...req.body };
    if (updates.title !== undefined) {
      updates.title = String(updates.title).trim();
      if (!updates.title) {
        return res
          .status(400)
          .json({ success: false, message: "Program title is required" });
      }
    }
    const updated = await WorkoutProgram.updateProgramByIdForTrainer(
      req.params.id,
      req.user.id,
      updates,
    );

    if (updated === null) {
      return res
        .status(400)
        .json({ success: false, message: "Only the title and description can be changed" });
    }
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

async function duplicateProgram(req, res, next) {
  try {
    const source = await findOwnedProgram(req, res);
    if (!source) return;

    const title =
      req.body.title === undefined ? undefined : String(req.body.title).trim();
    if (title !== undefined && !title) {
      return res
        .status(400)
        .json({ success: false, message: "Duplicate title cannot be empty" });
    }

    const duplicate = await ProgramShare.duplicateProgram(source, req.user.id, { title });
    return res.status(201).json({
      success: true,
      message: "Program duplicated and ready to edit",
      data: { program: duplicate },
    });
  } catch (error) {
    next(error);
  }
}

async function createWorkout(req, res, next) {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) {
      return res
        .status(400)
        .json({ success: false, message: "Workout name is required" });
    }

    const program = await findOwnedProgram(req, res);
    if (!program) return;

    const workout = await ProgramWorkout.createWorkout({
      workoutProgramId: program.id,
      name,
    });

    return res
      .status(201)
      .json({ success: true, message: "Workout added", data: { workout } });
  } catch (error) {
    next(error);
  }
}

async function updateWorkout(req, res, next) {
  try {
    const name = String(req.body.name || "").trim();
    if (!name) {
      return res
        .status(400)
        .json({ success: false, message: "Workout name is required" });
    }

    const program = await findOwnedProgram(req, res);
    if (!program) return;

    const updated = await ProgramWorkout.renameWorkout(
      req.params.workoutId,
      program.id,
      name,
    );
    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Workout not found" });
    }

    return res.json({ success: true, message: "Workout updated" });
  } catch (error) {
    next(error);
  }
}

async function deleteWorkout(req, res, next) {
  try {
    const program = await findOwnedProgram(req, res);
    if (!program) return;

    const deleted = await ProgramWorkout.deleteWorkout(
      req.params.workoutId,
      program.id,
    );
    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Workout not found" });
    }

    return res.json({ success: true, message: "Workout deleted" });
  } catch (error) {
    next(error);
  }
}

async function duplicateWorkout(req, res, next) {
  try {
    const sourceProgram = await findOwnedProgram(req, res);
    if (!sourceProgram) return;

    const targetProgramId = req.body.target_program_id || sourceProgram.id;
    const targetProgram = await WorkoutProgram.findProgramByIdForTrainer(
      targetProgramId,
      req.user.id,
    );
    if (!targetProgram) {
      return res
        .status(404)
        .json({ success: false, message: "Target workout program not found" });
    }

    const name =
      req.body.name === undefined ? undefined : String(req.body.name).trim();
    if (name !== undefined && !name) {
      return res
        .status(400)
        .json({ success: false, message: "Duplicate workout name cannot be empty" });
    }

    const workout = await ProgramShare.duplicateWorkoutToProgram({
      sourceProgramId: sourceProgram.id,
      sourceWorkoutId: req.params.workoutId,
      targetProgramId: targetProgram.id,
      name,
    });
    if (!workout) {
      return res
        .status(404)
        .json({ success: false, message: "Workout not found" });
    }

    return res.status(201).json({
      success: true,
      message: "Workout duplicated and ready to edit",
      data: { workout, target_program_id: targetProgram.id },
    });
  } catch (error) {
    next(error);
  }
}

async function addExerciseToProgram(req, res, next) {
  try {
    const { workout_id, exercise_id, reps, notes } = req.body;
    const sets = parseOptionalNumber(req.body.sets) ?? 3;
    const targetWeightKg = parseOptionalNumber(req.body.target_weight_kg);
    const restSeconds = parseOptionalNumber(req.body.rest_seconds);

    if (!workout_id || !exercise_id) {
      return res.status(400).json({
        success: false,
        message: "workout_id and exercise_id are required",
      });
    }
    if ([sets, targetWeightKg, restSeconds].some(Number.isNaN) || sets < 1) {
      return res.status(400).json({
        success: false,
        message: "Sets, weight, and rest must be positive numbers",
      });
    }

    const program = await findOwnedProgram(req, res);
    if (!program) return;

    const workout = await ProgramWorkout.findWorkoutInProgram(
      workout_id,
      program.id,
    );
    if (!workout) {
      return res
        .status(404)
        .json({ success: false, message: "Workout not found in this program" });
    }

    const exercise = await Exercise.findExerciseByIdForTrainer(
      exercise_id,
      req.user.id,
    );
    if (!exercise) {
      return res
        .status(404)
        .json({ success: false, message: "Exercise not found" });
    }

    const item = await WorkoutProgramExercise.addExerciseToProgram({
      workoutProgramId: program.id,
      workoutId: workout.id,
      exerciseId: exercise.id,
      sets,
      reps: String(reps || "10").trim(),
      targetWeightKg,
      restSeconds,
      notes: notes || null,
    });

    return res
      .status(201)
      .json({
        success: true,
        message: "Exercise added to workout",
        data: { item },
      });
  } catch (error) {
    next(error);
  }
}

async function updateProgramExercise(req, res, next) {
  try {
    const updates = {};
    if (req.body.sets !== undefined) {
      updates.sets = parseOptionalNumber(req.body.sets);
    }
    if (req.body.exercise_id !== undefined) {
      updates.exercise_id = Number(req.body.exercise_id);
      if (!Number.isInteger(updates.exercise_id) || updates.exercise_id < 1) {
        return res.status(400).json({ success: false, message: "A valid exercise is required" });
      }
    }
    if (req.body.target_weight_kg !== undefined) {
      updates.target_weight_kg = parseOptionalNumber(req.body.target_weight_kg);
    }
    if (req.body.rest_seconds !== undefined) {
      updates.rest_seconds = parseOptionalNumber(req.body.rest_seconds);
    }
    if (Object.values(updates).some(Number.isNaN) || updates.sets === null) {
      return res.status(400).json({
        success: false,
        message: "Sets, weight, and rest must be positive numbers",
      });
    }
    if (req.body.reps !== undefined) {
      updates.reps = String(req.body.reps).trim() || "10";
    }
    if (req.body.notes !== undefined) {
      updates.notes = req.body.notes || null;
    }

    const program = await findOwnedProgram(req, res);
    if (!program) return;

    if (updates.exercise_id !== undefined) {
      const exercise = await Exercise.findExerciseByIdForTrainer(
        updates.exercise_id,
        req.user.id,
      );
      if (!exercise) {
        return res.status(404).json({ success: false, message: "Exercise not found" });
      }
    }

    const updated = await WorkoutProgramExercise.updateProgramExercise(
      req.params.itemId,
      program.id,
      updates,
    );
    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Program exercise not found" });
    }

    return res.json({ success: true, message: "Exercise updated" });
  } catch (error) {
    next(error);
  }
}

async function reorderProgramExercises(req, res, next) {
  try {
    const itemIds = Array.isArray(req.body.item_ids) ? req.body.item_ids : [];
    const program = await findOwnedProgram(req, res);
    if (!program) return;
    const workout = await ProgramWorkout.findWorkoutInProgram(req.params.workoutId, program.id);
    if (!workout) {
      return res.status(404).json({ success: false, message: "Workout not found in this program" });
    }
    const reordered = await WorkoutProgramExercise.reorderExercises(
      program.id,
      workout.id,
      itemIds,
    );
    if (!reordered) {
      return res.status(400).json({ success: false, message: "Invalid exercise order" });
    }
    return res.json({ success: true, message: "Exercise order updated" });
  } catch (error) {
    next(error);
  }
}

async function removeProgramExercise(req, res, next) {
  try {
    const program = await findOwnedProgram(req, res);
    if (!program) return;

    const removed = await WorkoutProgramExercise.removeProgramExercise(
      req.params.itemId,
      program.id,
    );
    if (!removed) {
      return res
        .status(404)
        .json({ success: false, message: "Program exercise not found" });
    }

    return res.json({ success: true, message: "Exercise removed" });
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

    const program = await findOwnedProgram(req, res);
    if (!program) return;
    if (!program.is_active) {
      return res.status(400).json({
        success: false,
        message: "This program has been deactivated by an administrator",
      });
    }

    const client = await Client.findClientByIdForTrainer(
      client_id,
      req.user.id,
    );
    if (!client) {
      return res
        .status(404)
        .json({ success: false, message: "Client not found" });
    }

    const existing = await Assignment.findAssignmentForClientProgram(
      client_id,
      program.id,
    );
    if (existing) {
      return res.json({
        success: true,
        message: `${program.title} is already assigned to ${client.name}`,
        data: { assignment: existing, already_assigned: true },
      });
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
        data: { assignment, already_assigned: false },
      });
  } catch (error) {
    next(error);
  }
}

// Copies of another trainer's program can't be passed on; only the original
// creator decides who sees their work.
function isCopyOfOthersProgram(program, trainerId) {
  return (
    program.copied_from_trainer_id &&
    Number(program.copied_from_trainer_id) !== Number(trainerId)
  );
}

async function updateSharing(req, res, next) {
  try {
    const program = await findOwnedProgram(req, res);
    if (!program) return;

    const isShared = Boolean(req.body.is_shared);
    if (isShared && isCopyOfOthersProgram(program, req.user.id)) {
      return res.status(403).json({
        success: false,
        message:
          "This program is a copy of another trainer's work and can't be shared",
      });
    }

    await ProgramShare.setShared(program.id, req.user.id, isShared);
    return res.json({
      success: true,
      message: isShared
        ? "Shared with all trainers"
        : "Program is now private",
      data: { is_shared: isShared },
    });
  } catch (error) {
    next(error);
  }
}

async function listSharedLibrary(req, res, next) {
  try {
    const programs = await ProgramShare.listSharedLibrary(req.user.id);
    return res.json({ success: true, data: { programs } });
  } catch (error) {
    next(error);
  }
}

async function getSharedProgram(req, res, next) {
  try {
    const program = await ProgramShare.findSharedProgram(
      req.params.id,
      req.user.id,
    );
    if (!program) {
      return res
        .status(404)
        .json({ success: false, message: "Shared program not found" });
    }

    const workouts = await ProgramWorkout.listWorkoutsWithExercises(program.id);
    return res.json({ success: true, data: { program, workouts } });
  } catch (error) {
    next(error);
  }
}

async function duplicateSharedProgram(req, res, next) {
  try {
    const program = await ProgramShare.findSharedProgram(
      req.params.id,
      req.user.id,
    );
    if (!program) {
      return res
        .status(404)
        .json({ success: false, message: "Shared program not found" });
    }

    const duplicate = await ProgramShare.duplicateProgram(program, req.user.id);
    return res.status(201).json({
      success: true,
      message: "Program duplicated to your programs",
      data: { program: duplicate },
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
  duplicateProgram,
  createWorkout,
  updateWorkout,
  deleteWorkout,
  duplicateWorkout,
  addExerciseToProgram,
  updateProgramExercise,
  reorderProgramExercises,
  removeProgramExercise,
  assignProgram,
  listAssignments,
  updateSharing,
  listSharedLibrary,
  getSharedProgram,
  duplicateSharedProgram,
};
