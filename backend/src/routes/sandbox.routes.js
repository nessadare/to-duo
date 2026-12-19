const express = require("express");
const { z } = require("zod");

const {
  listSandboxItems,
  createSandboxItem,
  updateSandboxItem,
  deleteSandboxItem,
} = require("../controllers/sandbox.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const SANDBOX_TYPES = ["task", "link", "note", "resource", "mediagrid", "calendar"];

// Field checks mirror §6's merge logic — url/source are optional there too
// ("url = item.data.url (or item.text)"), so a missing field isn't an error,
// only a wrong-shaped one is. task/note have no §6-defined data fields.
const urlDataSchema = z.object({ url: z.string().url().optional() }).passthrough();
const sourceDataSchema = z.object({ source: z.string().url().optional() }).passthrough();
const calendarDataSchema = z
  .object({
    startAt: z.coerce.date().optional(),
    endAt: z.coerce.date().optional(),
  })
  .passthrough()
  .refine((data) => !data.startAt || !data.endAt || data.endAt > data.startAt, {
    message: "endAt must be after startAt",
    path: ["endAt"],
  });
const freeformDataSchema = z.record(z.any());

const SANDBOX_DATA_SCHEMAS = {
  link: urlDataSchema,
  resource: urlDataSchema,
  mediagrid: sourceDataSchema,
  calendar: calendarDataSchema,
  task: freeformDataSchema,
  note: freeformDataSchema,
};

function checkDataAgainstType(data, type, ctx) {
  if (data === undefined || data === null) {
    return;
  }

  const result = SANDBOX_DATA_SCHEMAS[type].safeParse(data);
  if (!result.success) {
    result.error.issues.forEach((issue) => {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue.message, path: ["data", ...issue.path] });
    });
  }
}

const createSandboxItemSchema = z
  .object({
    type: z.enum(SANDBOX_TYPES),
    text: z.string().min(1),
    data: z.record(z.any()).optional(),
    tags: z.array(z.string()).optional(),
  })
  .strict()
  .superRefine((body, ctx) => checkDataAgainstType(body.data, body.type, ctx));

const updateSandboxItemSchema = z
  .object({
    type: z.enum(SANDBOX_TYPES).optional(),
    text: z.string().min(1).optional(),
    data: z.record(z.any()).nullable().optional(),
    tags: z.array(z.string()).optional(),
  })
  .strict()
  // Only cross-checked when `type` is in the same body — validation runs
  // before the DB is touched, so there's no existing row to look up a type from.
  .superRefine((body, ctx) => {
    if (body.type) {
      checkDataAgainstType(body.data, body.type, ctx);
    }
  });

router.get("/", listSandboxItems);
router.post("/", validate(createSandboxItemSchema), createSandboxItem);
router.put("/:id", validate(updateSandboxItemSchema), updateSandboxItem);
router.delete("/:id", deleteSandboxItem);

module.exports = router;
