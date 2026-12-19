const express = require("express");
const { z } = require("zod");

const { updateMediaItem, deleteMediaItem } = require("../controllers/media.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const updateMediaItemSchema = z
  .object({
    title: z.string().nullable().optional(),
    source: z.string().url().nullable().optional(),
    caption: z.string().nullable().optional(),
    alt: z.string().nullable().optional(),
    tags: z.array(z.string()).optional(),
    favorite: z.boolean().optional(),
  })
  .strict();

router.put("/:id", validate(updateMediaItemSchema), updateMediaItem);
router.delete("/:id", deleteMediaItem);

module.exports = router;
