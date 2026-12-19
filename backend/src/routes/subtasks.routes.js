const express = require("express");
const { z } = require("zod");

const { updateSubtask, deleteSubtask } = require("../controllers/tasks.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const updateSubtaskSchema = z
  .object({
    text: z.string().min(1).optional(),
    done: z.boolean().optional(),
    dueDate: z.coerce.date().nullable().optional(),
    note: z.string().nullable().optional(),
  })
  .strict();

router.put("/:id", validate(updateSubtaskSchema), updateSubtask);
router.delete("/:id", deleteSubtask);

module.exports = router;
