const express = require("express");
const { z } = require("zod");

const { listTiles, createTile, getTile, updateTile, deleteTile } = require("../controllers/tiles.controller");
const { createWidget } = require("../controllers/widgets.controller");
const authMiddleware = require("../middleware/auth.middleware");
const { authRateLimiter } = require("../middleware/rateLimit.middleware");
const { validate } = require("../middleware/validation.middleware");

const router = express.Router();

router.use(authMiddleware, authRateLimiter);

const createTileSchema = z
  .object({
    title: z.string().min(1),
    emoji: z.string().optional(),
    color: z.string().optional(),
    tags: z.array(z.string()).optional(),
    pinned: z.boolean().optional(),
    w: z.number().int().min(1).max(3).optional(),
    h: z.number().int().min(1).max(2).optional(),
  })
  .strict();

const updateTileSchema = z
  .object({
    title: z.string().min(1).optional(),
    emoji: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
    tags: z.array(z.string()).optional(),
    pinned: z.boolean().optional(),
    w: z.number().int().min(1).max(3).optional(),
    h: z.number().int().min(1).max(2).optional(),
    order: z.number().int().optional(),
  })
  .strict();

const createWidgetSchema = z
  .object({
    title: z.string().min(1),
    type: z.enum(["task", "resource", "note", "calendar", "mediagrid"]),
  })
  .strict();

router.get("/", listTiles);
router.post("/", validate(createTileSchema), createTile);
router.get("/:id", getTile);
router.put("/:id", validate(updateTileSchema), updateTile);
router.delete("/:id", deleteTile);
router.post("/:tileId/widgets", validate(createWidgetSchema), createWidget);

module.exports = router;
