const prisma = require("../lib/prisma");

const DEFAULT_TILE_COLOR = "#2A2A2A";

function notFound() {
  const error = new Error("Tile not found");
  error.status = 404;
  error.code = "NOT_FOUND";
  return error;
}

async function listTiles(req, res, next) {
  try {
    const tiles = await prisma.tile.findMany({
      where: { userId: req.userId },
      orderBy: { order: "asc" },
      include: { widgets: { orderBy: { order: "asc" } } },
    });

    res.status(200).json({ tiles });
  } catch (error) {
    next(error);
  }
}

async function createTile(req, res, next) {
  try {
    const { title, emoji, color, tags, pinned, w, h } = req.body;

    const last = await prisma.tile.findFirst({
      where: { userId: req.userId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const order = (last?.order ?? -1) + 1;

    const tile = await prisma.tile.create({
      data: {
        userId: req.userId,
        title,
        emoji,
        color: color ?? DEFAULT_TILE_COLOR,
        tags: tags ?? [],
        pinned: pinned ?? false,
        w: w ?? 1,
        h: h ?? 1,
        order,
      },
    });

    res.status(201).json({ tile });
  } catch (error) {
    next(error);
  }
}

async function getTile(req, res, next) {
  try {
    const tile = await prisma.tile.findFirst({
      where: { id: req.params.id, userId: req.userId },
      include: { widgets: true },
    });

    if (!tile) {
      throw notFound();
    }

    res.status(200).json({ tile });
  } catch (error) {
    next(error);
  }
}

async function updateTile(req, res, next) {
  try {
    const existing = await prisma.tile.findFirst({
      where: { id: req.params.id, userId: req.userId },
      select: { id: true },
    });

    if (!existing) {
      throw notFound();
    }

    const tile = await prisma.tile.update({
      where: { id: req.params.id },
      data: req.body,
    });

    res.status(200).json({ tile });
  } catch (error) {
    next(error);
  }
}

async function deleteTile(req, res, next) {
  try {
    const existing = await prisma.tile.findFirst({
      where: { id: req.params.id, userId: req.userId },
      select: { id: true },
    });

    if (!existing) {
      throw notFound();
    }

    await prisma.tile.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listTiles,
  createTile,
  getTile,
  updateTile,
  deleteTile,
};
