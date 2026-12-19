const express = require("express");
const { z } = require("zod");

const {
  listWidgets,
  updateWidget,
  deleteWidget,
} = require("../controllers/widgets.controller");
const {
  listTasks,
  createTask,
  reorderTasks,
  clearCompleted,
} = require("../controllers/tasks.controller");
const {
  listResources,
  createResource,
  reorderResources,
} = require("../controllers/resources.controller");
const { getNote, upsertNote } = require("../controllers/notes.controller");
const {
  listEvents,
  createEvent,
  reorderEvents,
} = require("../controllers/calendar.controller");
const {
  listMediaItems,
  createMediaItem,
  reorderMediaItems,
} = require("../controllers/media.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const WIDGET_TYPES = ["task", "resource", "note", "calendar", "mediagrid"];

const updateWidgetSchema = z
  .object({
    title: z.string().min(1).optional(),
    type: z.enum(WIDGET_TYPES).optional(),
    customHeight: z.coerce.number().int().nullable().optional(),
    order: z.number().int().optional(),
  })
  .strict();

const createTaskSchema = z
  .object({
    text: z.string().min(1),
    today: z.boolean().optional(),
    priority: z.enum(["high", "medium", "low"]).nullable().optional(),
    dueDate: z.coerce.date().nullable().optional(),
    recurrence: z.enum(["daily", "weekly"]).nullable().optional(),
    note: z.string().nullable().optional(),
  })
  .strict();

const reorderTasksSchema = z
  .object({
    taskIds: z.array(z.string()),
  })
  .strict();

const createResourceSchema = z
  .object({
    url: z.string().url(),
    title: z.string().optional(),
    description: z.string().optional(),
    notes: z.string().optional(),
    rating: z.number().int().min(0).max(5).nullable().optional(),
    tag: z.string().optional(),
  })
  .strict();

const reorderResourcesSchema = z
  .object({
    resourceIds: z.array(z.string()),
  })
  .strict();

const upsertNoteSchema = z
  .object({
    title: z.string().nullable().optional(),
    content: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
  })
  .strict();

const createEventSchema = z
  .object({
    title: z.string().min(1),
    startAt: z.coerce.date(),
    endAt: z.coerce.date(),
    allDay: z.boolean().optional(),
    location: z.string().optional(),
    description: z.string().optional(),
    color: z.string().optional(),
    recurrence: z.enum(["daily", "weekly", "monthly"]).nullable().optional(),
  })
  .strict()
  .refine((data) => data.endAt > data.startAt, {
    message: "endAt must be after startAt",
    path: ["endAt"],
  });

const reorderEventsSchema = z
  .object({
    eventIds: z.array(z.string()),
  })
  .strict();

const createMediaItemSchema = z
  .object({
    title: z.string().optional(),
    source: z.string().url().optional(),
    caption: z.string().optional(),
    alt: z.string().optional(),
    tags: z.array(z.string()).optional(),
  })
  .strict();

const reorderMediaItemsSchema = z
  .object({
    mediaIds: z.array(z.string()),
  })
  .strict();

router.get("/", listWidgets);
router.put("/:id", validate(updateWidgetSchema), updateWidget);
router.delete("/:id", deleteWidget);
router.get("/:widgetId/tasks", listTasks);
router.post("/:widgetId/tasks", validate(createTaskSchema), createTask);
router.post(
  "/:widgetId/tasks/reorder",
  validate(reorderTasksSchema),
  reorderTasks,
);
router.post("/:widgetId/tasks/clear-completed", clearCompleted);
router.get("/:widgetId/resources", listResources);
router.post(
  "/:widgetId/resources",
  validate(createResourceSchema),
  createResource,
);
router.post(
  "/:widgetId/resources/reorder",
  validate(reorderResourcesSchema),
  reorderResources,
);
router.get("/:widgetId/note", getNote);
router.put("/:widgetId/note", validate(upsertNoteSchema), upsertNote);
router.get("/:widgetId/events", listEvents);
router.post("/:widgetId/events", validate(createEventSchema), createEvent);
router.post(
  "/:widgetId/events/reorder",
  validate(reorderEventsSchema),
  reorderEvents,
);
router.get("/:widgetId/media", listMediaItems);
router.post(
  "/:widgetId/media",
  validate(createMediaItemSchema),
  createMediaItem,
);
router.post(
  "/:widgetId/media/reorder",
  validate(reorderMediaItemsSchema),
  reorderMediaItems,
);

module.exports = router;
