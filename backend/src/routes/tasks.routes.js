const express = require("express");
const { z } = require("zod");

const { updateTask, deleteTask, createSubtask } = require("../controllers/tasks.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const PRIORITIES = ["high", "medium", "low"];
const RECURRENCES = ["daily", "weekly"];

const updateTaskSchema = z
  .object({
    text: z.string().min(1).optional(),
    done: z.boolean().optional(),
    priority: z.enum(PRIORITIES).nullable().optional(),
    dueDate: z.coerce.date().nullable().optional(),
    recurrence: z.enum(RECURRENCES).nullable().optional(),
    note: z.string().nullable().optional(),
  })
  .strict();

const createSubtaskSchema = z
  .object({
    text: z.string().min(1),
    dueDate: z.coerce.date().nullable().optional(),
    note: z.string().nullable().optional(),
  })
  .strict();

router.put("/:id", validate(updateTaskSchema), updateTask);
router.delete("/:id", deleteTask);
router.post("/:id/subtasks", validate(createSubtaskSchema), createSubtask);

module.exports = router;
