const express = require("express");
const { z } = require("zod");

const { updateResource, deleteResource } = require("../controllers/resources.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const updateResourceSchema = z
  .object({
    url: z.string().url().optional(),
    title: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
    rating: z.number().int().min(1).max(5).nullable().optional(),
    tag: z.string().nullable().optional(),
    read: z.boolean().optional(),
    favorite: z.boolean().optional(),
  })
  .strict();

router.put("/:id", validate(updateResourceSchema), updateResource);
router.delete("/:id", deleteResource);

module.exports = router;
