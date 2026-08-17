const Client = require("../models/Client");
const WorkoutProgram = require("../models/WorkoutProgram");
const Assignment = require("../models/Assignment");
const { hashPassword } = require("../utils/password");

async function dashboard(req, res, next) {
  try {
    const [clients, programs, assignments] = await Promise.all([
      Client.listClientsForTrainer(req.user.id, {
      limit: 5,
      offset: 0,
      }),
      WorkoutProgram.listProgramsForTrainer(req.user.id, {
        limit: 5,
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

async function createClient(req, res, next) {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Name, email, and password are required",
        });
    }

    const client = await Client.createClient({
      name,
      email,
      password: hashPassword(password),
      trainerId: req.user.id,
    });

    return res
      .status(201)
      .json({ success: true, message: "Client created", data: { client } });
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

module.exports = {
  dashboard,
  createClient,
  listClients,
  getClient,
  updateClient,
  deleteClient,
};
