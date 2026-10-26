const Client = require("../models/Client");
const WorkoutProgram = require("../models/WorkoutProgram");
const Assignment = require("../models/Assignment");
const WorkoutSession = require("../models/WorkoutSession");
const User = require("../models/User");
const { hashPassword } = require("../utils/password");
const { formatTrainerCode } = require("../utils/trainerCode");
const {
  checkName,
  checkEmail,
  checkPassword,
  checkUsername,
  generateTemporaryPassword,
} = require("../utils/validation");

async function dashboard(req, res, next) {
  try {
    const [clients, programs, assignments] = await Promise.all([
      Client.listClientsForTrainer(req.user.id, {
        limit: 200,
        offset: 0,
      }),
      WorkoutProgram.listProgramsForTrainer(req.user.id, {
        limit: 200,
        offset: 0,
      }),
      Assignment.listAssignmentsForTrainer(req.user.id),
    ]);

    return res.json({
      success: true,
      message: "Trainer dashboard loaded",
      data: {
        trainer: {
          id: req.user.id,
          username: req.user.username,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          weight_unit: req.user.weight_unit || "kg",
          trainer_code: formatTrainerCode(
            req.user.trainer_code || (await User.ensureTrainerCode(req.user.id)),
          ),
        },
        clientCount: clients.length,
        programCount: programs.length,
        assignmentCount: assignments.length,
        clients,
        programs,
        assignments,
      },
    });
  } catch (error) {
    next(error);
  }
}

// Trainer creates a login for a client. Leave the password blank to have one
// generated; the response includes it once so the trainer can pass it on.
async function createClient(req, res, next) {
  try {
    const name = String(req.body.name ?? "").trim();
    const email = String(req.body.email ?? "").trim().toLowerCase();
    const username = String(req.body.username ?? "").trim();
    const typedPassword = String(req.body.password ?? "");
    const password = typedPassword || generateTemporaryPassword();

    const fieldError =
      checkName(name) ||
      checkEmail(email) ||
      (username ? checkUsername(username) : null) ||
      checkPassword(password);
    if (fieldError) {
      return res.status(400).json({ success: false, message: fieldError });
    }

    if (await User.findByEmail(email)) {
      return res
        .status(409)
        .json({ success: false, message: "An account with this email already exists" });
    }
    if (username && (await User.findByUsername(username))) {
      return res
        .status(409)
        .json({ success: false, message: "That username is taken. Try another one" });
    }

    const client = await Client.createClient({
      name,
      email,
      username,
      password: hashPassword(password),
      trainerId: req.user.id,
      mustChangePassword: true,
    });

    return res.status(201).json({
      success: true,
      message: "Client account created",
      data: {
        client: {
          id: client.id,
          name: client.name,
          email: client.email,
          username: client.username,
        },
        // Shown once so the trainer can share it; never stored in plain text.
        login: {
          email: client.email,
          password,
          generated: !typedPassword,
        },
      },
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ success: false, message: "That email or username is already in use" });
    }
    next(error);
  }
}

async function regenerateCode(req, res, next) {
  try {
    const code = await User.assignTrainerCode(req.user.id);
    return res.json({
      success: true,
      message: "New trainer code created. The old code no longer works.",
      data: { trainer_code: formatTrainerCode(code) },
    });
  } catch (error) {
    next(error);
  }
}

async function listClients(req, res, next) {
  try {
    const search = req.query.search || "";
    const limit = Number(req.query.limit) || 20;
    const offset = Number(req.query.offset) || 0;

    const clients = await Client.listClientsForTrainer(req.user.id, {
      search,
      limit,
      offset,
    });

    return res.json({ success: true, data: { clients } });
  } catch (error) {
    next(error);
  }
}

async function getClient(req, res, next) {
  try {
    const client = await Client.findClientByIdForTrainer(
      req.params.id,
      req.user.id,
    );

    if (!client) {
      return res
        .status(404)
        .json({ success: false, message: "Client not found" });
    }

    return res.json({ success: true, data: { client } });
  } catch (error) {
    next(error);
  }
}

async function updateClient(req, res, next) {
  try {
    const updated = await Client.updateClientByIdForTrainer(
      req.params.id,
      req.user.id,
      req.body,
    );

    if (!updated) {
      return res
        .status(404)
        .json({ success: false, message: "Client not found" });
    }

    return res.json({ success: true, message: "Client updated" });
  } catch (error) {
    next(error);
  }
}

async function deleteClient(req, res, next) {
  try {
    const deleted = await Client.deleteClientByIdForTrainer(
      req.params.id,
      req.user.id,
    );

    if (!deleted) {
      return res
        .status(404)
        .json({ success: false, message: "Client not found" });
    }

    return res.json({ success: true, message: "Client deleted" });
  } catch (error) {
    next(error);
  }
}

async function listSessions(req, res, next) {
  try {
    const sessions = await WorkoutSession.listSessionsForTrainer(req.user.id, {
      clientId: req.query.client_id || null,
      limit: Number(req.query.limit) || 50,
    });
    return res.json({ success: true, data: { sessions } });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  dashboard,
  regenerateCode,
  listSessions,
  createClient,
  listClients,
  getClient,
  updateClient,
  deleteClient,
};
