const express = require("express");
const { z } = require("zod");

const { updateEvent, deleteEvent } = require("../controllers/calendar.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const RECURRENCES = ["daily", "weekly", "monthly"];

const updateEventSchema = z
  .object({
    title: z.string().min(1).optional(),
    startAt: z.coerce.date().optional(),
    endAt: z.coerce.date().optional(),
    allDay: z.boolean().optional(),
    location: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
    recurrence: z.enum(RECURRENCES).nullable().optional(),
  })
  .strict();

router.put("/:id", validate(updateEventSchema), updateEvent);
router.delete("/:id", deleteEvent);

module.exports = router;
