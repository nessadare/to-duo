const prisma = require("../lib/prisma");

function notFound(message) {
  const error = new Error(message);
  error.status = 404;
  error.code = "NOT_FOUND";
  return error;
}

function listWidgets(_req, res) {
  res.status(501).json({
    error: {
      code: "NOT_IMPLEMENTED",
      message: "listWidgets is not implemented yet",
      details: [],
    },
  });
}

async function createWidget(req, res, next) {
  try {
    const { tileId } = req.params;
    const { title, type } = req.body;

    const tile = await prisma.tile.findFirst({
      where: { id: tileId, userId: req.userId },
      select: { id: true },
    });

    if (!tile) {
      throw notFound("Tile not found");
    }

    const last = await prisma.widget.findFirst({
      where: { tileId },
      orderBy: { order: "desc" },
      select: { order: true },
    });
    const order = (last?.order ?? -1) + 1;

    const widget = await prisma.widget.create({
      data: { tileId, title, type, order },
    });

    res.status(201).json({ widget });
  } catch (error) {
    next(error);
  }
}

async function updateWidget(req, res, next) {
  try {
    const existing = await prisma.widget.findFirst({
      where: { id: req.params.id, tile: { userId: req.userId } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Widget not found");
    }

    const widget = await prisma.widget.update({
      where: { id: req.params.id },
      data: (() => {
        // Sanitize and coerce incoming update fields to avoid Prisma type errors
        const allowed = {};
        if (Object.prototype.hasOwnProperty.call(req.body, "title")) {
          allowed.title = req.body.title;
        }
        if (Object.prototype.hasOwnProperty.call(req.body, "type")) {
          allowed.type = req.body.type;
        }
        if (Object.prototype.hasOwnProperty.call(req.body, "order")) {
          allowed.order = req.body.order;
        }
        if (Object.prototype.hasOwnProperty.call(req.body, "customHeight")) {
          const v = req.body.customHeight;
          if (v === null) {
            allowed.customHeight = null;
          } else {
            const n = Number(v);
            if (Number.isFinite(n)) {
              allowed.customHeight = Math.trunc(n);
            } else {
              // invalid numeric value - coerce to null to avoid Prisma crash
              allowed.customHeight = null;
            }
          }
        }

        return allowed;
      })(),
    });

    res.status(200).json({ widget });
  } catch (error) {
    next(error);
  }
}

async function deleteWidget(req, res, next) {
  try {
    const existing = await prisma.widget.findFirst({
      where: { id: req.params.id, tile: { userId: req.userId } },
      select: { id: true },
    });

    if (!existing) {
      throw notFound("Widget not found");
    }

    await prisma.widget.delete({ where: { id: req.params.id } });

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listWidgets,
  createWidget,
  updateWidget,
  deleteWidget,
};
