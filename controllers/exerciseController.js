const Exercise = require("../models/Exercise");

async function listExercises(req, res, next) {
  try {
    const search = req.query.search || "";
    const limit = Number(req.query.limit) || 500;
    const offset = Number(req.query.offset) || 0;

    const exercises = await Exercise.listExercisesForTrainer(req.user.id, {
      search,
      limit,
      offset,
    });

    return res.json({ success: true, data: { exercises } });
  } catch (error) {
    next(error);
  }
}

async function createExercise(req, res, next) {
  try {
    const { name, description, category, equipment, difficulty } = req.body;

    if (!name) {
      return res
        .status(400)
        .json({ success: false, message: "Exercise name is required" });
    }

    const exercise = await Exercise.createExercise({
      name,
      description,
      category,
      equipment,
      difficulty,
      createdBy: req.user.id,
    });

    return res
      .status(201)
      .json({ success: true, message: "Exercise created", data: { exercise } });
  } catch (error) {
    next(error);
  }
}

async function getExercise(req, res, next) {
  try {
    const exercise = await Exercise.findExerciseByIdForTrainer(
      req.params.id,
      req.user.id,
    );

    if (!exercise) {
      return res
        .status(404)
        .json({ success: false, message: "Exercise not found" });
    }

    return res.json({ success: true, data: { exercise } });
  } catch (error) {
    next(error);
  }
}

async function updateExercise(req, res, next) {
  try {
    const updated = await Exercise.updateExerciseByIdForTrainer(
      req.params.id,
      req.user.id,
      req.body,
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Exercise not found" });
    }

    return res.json({ success: true, message: "Exercise updated" });
  } catch (error) {
    next(error);
  }
}

async function deleteExercise(req, res, next) {
  try {
    const deleted = await Exercise.deleteExerciseByIdForTrainer(
      req.params.id,
      req.user.id,
    );

    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Exercise not found" });
    }

    return res.json({ success: true, message: "Exercise deleted" });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listExercises,
  createExercise,
  getExercise,
  updateExercise,
  deleteExercise,
};
