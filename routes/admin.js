const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const User = require("../models/User");
const WorkoutProgram = require("../models/WorkoutProgram");
const Exercise = require("../models/Exercise");
const Assignment = require("../models/Assignment");
const ProgressLog = require("../models/ProgressLog");
const { hashPassword } = require("../utils/password");

const router = express.Router();

router.get(
  "/dashboard",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const [users, programs, assignments, exercises] = await Promise.all([
        User.listUsers({ limit: 10, offset: 0 }),
        WorkoutProgram.listProgramsForAdmin({ limit: 10, offset: 0 }),
        Assignment.listAssignmentsForAdmin(),
        Exercise.listExercisesForAdmin({ limit: 10, offset: 0 }),
      ]);

      const history = [];
      for (const user of users) {
        const logs = await ProgressLog.listProgressLogsForClient(user.id);
        history.push(
          ...logs.map((entry) => ({ ...entry, user_name: user.name })),
        );
      }

      return res.json({
        success: true,
        data: {
          summary: {
            users: users.length,
            programs: programs.length,
            assignments: assignments.length,
            exercises: exercises.length,
          },
          users: users.slice(0, 10),
          programs,
          assignments,
          exercises,
          history: history.slice(0, 20),
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/users",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const search = req.query.search || "";
      const role = req.query.role || null;
      const limit = Number(req.query.limit) || 50;
      const offset = Number(req.query.offset) || 0;

      const users = await User.listUsers({ search, role, limit, offset });
      return res.json({ success: true, data: { users } });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/users",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const {
        username,
        name,
        email,
        password,
        role = "client",
        trainer_id = null,
        is_admin = false,
        is_active = true,
      } = req.body;

      if (!name || !email || !password) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Name, email, and password are required",
          });
      }

      const existing = await User.findByEmail(email);
      if (existing) {
        return res
          .status(409)
          .json({ success: false, message: "User already exists" });
      }

      const created = await User.createUser({
        username,
        name,
        email,
        password: hashPassword(password),
        role,
        trainerId: trainer_id,
        isAdmin: Boolean(is_admin),
        isActive: Boolean(is_active),
      });

      return res
        .status(201)
        .json({
          success: true,
          message: "User created",
          data: { user: created },
        });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/users/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const user = await User.findById(req.params.id);
      if (!user) {
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      }

      return res.json({ success: true, data: { user } });
    } catch (error) {
      next(error);
    }
  },
);

router.put(
  "/users/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const updated = await User.updateUserById(req.params.id, req.body);
      if (!updated) {
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      }

      return res.json({ success: true, message: "User updated" });
    } catch (error) {
      next(error);
    }
  },
);

router.put(
  "/users/:id/password",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { password } = req.body;
      if (!password) {
        return res
          .status(400)
          .json({ success: false, message: "Password is required" });
      }

      const changed = await User.updatePasswordById(
        req.params.id,
        hashPassword(password),
      );
      if (!changed) {
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      }

      return res.json({ success: true, message: "Password updated" });
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/users/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const deleted = await User.deleteUserById(req.params.id);
      if (!deleted) {
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      }

      return res.json({ success: true, message: "User deleted" });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/programs",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const search = req.query.search || "";
      const limit = Number(req.query.limit) || 50;
      const offset = Number(req.query.offset) || 0;

      const programs = await WorkoutProgram.listProgramsForAdmin({
        search,
        limit,
        offset,
      });
      return res.json({ success: true, data: { programs } });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/assignments/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const assignments = await Assignment.listAssignmentsForAdmin();
      const assignment = assignments.find(
        (item) => Number(item.id) === Number(req.params.id),
      );

      if (!assignment) {
        return res
          .status(404)
          .json({ success: false, message: "Assignment not found" });
      }

      return res.json({ success: true, data: { assignment } });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/programs",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { title, description, is_active = true, trainer_id } = req.body;
      if (!title) {
        return res
          .status(400)
          .json({ success: false, message: "Program title is required" });
      }

      const program = await WorkoutProgram.createProgram({
        trainerId: trainer_id || req.user.id,
        title,
        description,
        isActive: Boolean(is_active),
      });

      return res
        .status(201)
        .json({ success: true, message: "Program created", data: { program } });
    } catch (error) {
      next(error);
    }
  },
);

router.put(
  "/programs/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const updated = await WorkoutProgram.updateProgramByAdmin(
        req.params.id,
        req.body,
      );
      if (!updated) {
        return res
          .status(404)
          .json({ success: false, message: "Program not found" });
      }

      return res.json({ success: true, message: "Program updated" });
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/programs/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const deleted = await WorkoutProgram.deleteProgramByAdmin(req.params.id);
      if (!deleted) {
        return res
          .status(404)
          .json({ success: false, message: "Program not found" });
      }

      return res.json({ success: true, message: "Program deleted" });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/assignments",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const assignments = await Assignment.listAssignmentsForAdmin();
      return res.json({ success: true, data: { assignments } });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/assignments",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const { client_id, workout_program_id, due_date, status, notes } =
        req.body;
      if (!client_id || !workout_program_id) {
        return res
          .status(400)
          .json({
            success: false,
            message: "client_id and workout_program_id are required",
          });
      }

      const assignment = await Assignment.assignProgramToClient({
        clientId: client_id,
        workoutProgramId: workout_program_id,
        assignedBy: req.user.id,
        dueDate: due_date,
        status,
        notes,
      });

      return res
        .status(201)
        .json({
          success: true,
          message: "Assignment created",
          data: { assignment },
        });
    } catch (error) {
      next(error);
    }
  },
);

router.put(
  "/assignments/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const updated = await Assignment.updateAssignmentByAdmin(
        req.params.id,
        req.body,
      );

      if (!updated) {
        return res
          .status(404)
          .json({ success: false, message: "Assignment not found" });
      }

      return res.json({ success: true, message: "Assignment updated" });
    } catch (error) {
      next(error);
    }
  },
);

router.delete(
  "/assignments/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const deleted = await Assignment.deleteAssignmentByAdmin(req.params.id);
      if (!deleted) {
        return res
          .status(404)
          .json({ success: false, message: "Assignment not found" });
      }

      return res.json({ success: true, message: "Assignment deleted" });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/exercises",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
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
        .json({
          success: true,
          message: "Exercise created",
          data: { exercise },
        });
    } catch (error) {
      next(error);
    }
  },
);

router.get(
  "/exercises",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const search = req.query.search || "";
      const limit = Number(req.query.limit) || 50;
      const offset = Number(req.query.offset) || 0;

      const exercises = await Exercise.listExercisesForAdmin({
        search,
        limit,
        offset,
      });

      return res.json({ success: true, data: { exercises } });
    } catch (error) {
      next(error);
    }
  },
);

router.put(
  "/exercises/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const updated = await Exercise.updateExerciseByAdmin(
        req.params.id,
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
  },
);

router.delete(
  "/exercises/:id",
  authenticate,
  requireRole("admin"),
  async (req, res, next) => {
    try {
      const deleted = await Exercise.deleteExerciseByAdmin(req.params.id);

      if (!deleted) {
        return res
          .status(404)
          .json({ success: false, message: "Exercise not found" });
      }

      return res.json({ success: true, message: "Exercise deleted" });
    } catch (error) {
      next(error);
    }
  },
);

module.exports = router;
