const Assignment = require("../models/Assignment");
const Feedback = require("../models/Feedback");

function messageFromBody(body) {
  const message = String(body.message ?? "").trim();
  if (!message) return { error: "Message is required" };
  if (message.length > 2000) return { error: "Message must be 2000 characters or fewer" };
  return { message };
}

async function validateReply(assignmentId, replyToId) {
  if (replyToId === undefined || replyToId === null || replyToId === "") return null;
  const id = Number(replyToId);
  if (!Number.isInteger(id) || id < 1) throw Object.assign(new Error("Invalid reply_to_id"), { statusCode: 400 });
  const messages = await Feedback.listForAssignment(assignmentId);
  if (!messages.some((item) => Number(item.id) === id)) {
    throw Object.assign(new Error("Reply target must belong to this assignment"), { statusCode: 400 });
  }
  return id;
}

async function clientAssignment(req, res) {
  return Assignment.findAssignmentForClient(req.params.id, req.user.id);
}

async function trainerAssignment(req, res) {
  return Assignment.findAssignmentForTrainer(req.params.id, req.user.id);
}

async function getFeedback(req, res, next, findAssignment) {
  try {
    const assignment = await findAssignment(req, res);
    if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });
    await Feedback.markReadForAssignment(assignment.id, req.user.id);
    const feedback = await Feedback.listForAssignment(assignment.id);
    return res.json({ success: true, data: { feedback } });
  } catch (error) {
    next(error);
  }
}

async function postFeedback(req, res, next, findAssignment) {
  try {
    const assignment = await findAssignment(req, res);
    if (!assignment) return res.status(404).json({ success: false, message: "Assignment not found" });
    const { message, error } = messageFromBody(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    const replyToId = await validateReply(assignment.id, req.body.reply_to_id);
    const feedback = await Feedback.create({
      assignmentId: assignment.id,
      authorId: req.user.id,
      replyToId,
      message,
    });
    return res.status(201).json({ success: true, data: { feedback } });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getClientFeedback: (req, res, next) => getFeedback(req, res, next, clientAssignment),
  postClientFeedback: (req, res, next) => postFeedback(req, res, next, clientAssignment),
  getTrainerFeedback: (req, res, next) => getFeedback(req, res, next, trainerAssignment),
  postTrainerFeedback: (req, res, next) => postFeedback(req, res, next, trainerAssignment),
};
